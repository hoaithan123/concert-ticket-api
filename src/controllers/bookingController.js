const prisma = require("../utils/prisma");
const AppError = require("../utils/AppError");

// Hàm sinh mã Booking ngẫu nhiên (Ví dụ: BK-8F92A)
const generateBookingCode = () => {
    return 'BK-' + Math.random().toString(36).substring(2, 7).toUpperCase();
};

// 1. Core API: Đặt vé Concert (Chống Overselling & Idempotency chống Race Condition)
const createBooking = async (req, res, next) => {
    const { ticketCategoryId, quantity, voucherCode, idempotencyKey } = req.body;
    const userId = req.user.id;

    try {
        // A. Kiểm tra Idempotency Key ban đầu
        if (idempotencyKey) {
            const existingBooking = await prisma.booking.findUnique({
                where: { idempotencyKey },
                include: { items: { include: { ticketCategory: true } } }
            });

            if (existingBooking) {
                return res.status(200).json({
                    success: true,
                    message: "Yêu cầu đã từng được xử lý thành công (Idempotency Handled).",
                    isDuplicateHandled: true,
                    data: existingBooking
                });
            }
        }

        // B. Thực hiện Transaction nguyên tử để mua vé
        const result = await prisma.$transaction(async (tx) => {
            // 1. Kiểm tra Loại vé
            const category = await tx.ticketCategory.findUnique({
                where: { id: ticketCategoryId }
            });

            if (!category) {
                throw new AppError("Loại vé không tồn tại!", 404);
            }

            // 2. CHỐNG OVERSELLING: Cập nhật giảm số lượng vé khả dụng với điều kiện gác cổng
            const updateResult = await tx.ticketCategory.updateMany({
                where: {
                    id: ticketCategoryId,
                    availableQuantity: {
                        gte: quantity // Greater than or equal
                    }
                },
                data: {
                    availableQuantity: {
                        decrement: quantity // Trừ nguyên tử trong DB
                    }
                }
            });

            // Nếu updateResult.count === 0 nghĩa là đã bị HẾT VÉ trong thời gian chờ!
            if (updateResult.count === 0) {
                throw new AppError(`Rất tiếc! Loại vé "${category.name}" đã hết hoặc không đủ số lượng bạn yêu cầu.`, 400);
            }

            // 3. Tính toán tổng tiền
            const unitPrice = parseFloat(category.price);
            const totalAmount = unitPrice * quantity;
            let discountAmount = 0;
            let appliedVoucherId = null;

            // 4. Xử lý Voucher (nếu có)
            if (voucherCode) {
                const voucher = await tx.voucher.findUnique({
                    where: { code: voucherCode.toUpperCase() }
                });

                if (!voucher || !voucher.isActive) {
                    throw new AppError("Mã giảm giá không hợp lệ hoặc đã bị khóa!", 400);
                }

                if (new Date() > new Date(voucher.expiresAt)) {
                    throw new AppError("Mã giảm giá đã hết hạn sử dụng!", 400);
                }

                if (voucher.usedCount >= voucher.usageLimit) {
                    throw new AppError("Mã giảm giá này đã hết lượt sử dụng!", 400);
                }

                if (totalAmount < parseFloat(voucher.minOrderValue)) {
                    throw new AppError(`Đơn hàng phải từ ${voucher.minOrderValue} VNĐ trở lên mới áp dụng được mã này!`, 400);
                }

                // Tính tiền giảm
                if (voucher.discountType === 'PERCENTAGE') {
                    discountAmount = (totalAmount * parseFloat(voucher.discountValue)) / 100;
                } else {
                    discountAmount = parseFloat(voucher.discountValue);
                }

                if (discountAmount > totalAmount) {
                    discountAmount = totalAmount;
                }

                // Tăng lượt dùng của Voucher
                await tx.voucher.update({
                    where: { id: voucher.id },
                    data: { usedCount: { increment: 1 } }
                });

                appliedVoucherId = voucher.id;
            }

            const finalAmount = totalAmount - discountAmount;

            // 5. Tạo Booking chính thức
            const booking = await tx.booking.create({
                data: {
                    bookingCode: generateBookingCode(),
                    userId,
                    voucherId: appliedVoucherId,
                    totalAmount,
                    discountAmount,
                    finalAmount,
                    status: 'PENDING',
                    idempotencyKey: idempotencyKey || null,
                    items: {
                        create: [
                            {
                                ticketCategoryId,
                                quantity,
                                unitPrice,
                                totalPrice: totalAmount
                            }
                        ]
                    }
                },
                include: {
                    items: {
                        include: {
                            ticketCategory: true
                        }
                    },
                    voucher: true
                }
            });

            return booking;
        });

        res.status(201).json({
            success: true,
            message: "Giữ chỗ đặt vé thành công!",
            data: result
        });

    } catch (error) {
        // 🔥 XỬ LÝ TRIỆT ĐỂ RACE CONDITION IDEMPOTENCY KEY: 
        // Nếu 2 request trùng idempotencyKey gửi ĐỒNG THỜI trong cùng 1ms,
        // Request thứ 2 bị đụng P2002 (Prisma Unique Constraint Violation) ở cột idempotencyKey.
        // Ta truy vấn lại đơn vừa tạo bởi request thứ 1 và trả về 200 OK mượt mà!
        if (error.code === 'P2002') {
            const existingBooking = await prisma.booking.findUnique({
                where: { idempotencyKey },
                include: { items: { include: { ticketCategory: true } } }
            });

            if (existingBooking) {
                return res.status(200).json({
                    success: true,
                    message: "Yêu cầu đồng thời đã được xử lý thành công (Concurrent Idempotency Handled).",
                    isDuplicateHandled: true,
                    data: existingBooking
                });
            }
        }

        next(error);
    }
};

// 2. Customer: Lấy danh sách Booking của tôi
const getMyBookings = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const bookings = await prisma.booking.findMany({
            where: { userId },
            include: {
                items: {
                    include: {
                        ticketCategory: {
                            include: { concert: true }
                        }
                    }
                },
                voucher: true
            },
            orderBy: { createdAt: 'desc' }
        });

        res.status(200).json({
            success: true,
            results: bookings.length,
            data: bookings
        });
    } catch (error) {
        next(error);
    }
};

// 3. Operator Dashboard: Lấy toàn bộ Bookings
const getOperatorBookings = async (req, res, next) => {
    try {
        const bookings = await prisma.booking.findMany({
            include: {
                user: {
                    select: { id: true, email: true, fullName: true }
                },
                items: {
                    include: { ticketCategory: true }
                }
            },
            orderBy: { createdAt: 'desc' }
        });

        res.status(200).json({
            success: true,
            results: bookings.length,
            data: bookings
        });
    } catch (error) {
        next(error);
    }
};

// 4. Operator Dashboard: Chuyển trạng thái đơn vé NGUYÊN TỬ (Hoàn trả vé nếu CANCELLED hoặc EXPIRED)
const updateBookingStatus = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { status } = req.body; // PENDING, PAID, CANCELLED, EXPIRED

        const bookingId = parseInt(id);

        const result = await prisma.$transaction(async (tx) => {
            // A. Lấy thông tin đơn hàng hiện tại
            const booking = await tx.booking.findUnique({
                where: { id: bookingId },
                include: { items: true }
            });

            if (!booking) {
                throw new AppError("Không tìm thấy đơn đặt vé này!", 404);
            }

            // B. Ngăn chặn thao tác nếu đơn đã bị HỦY hoặc HẾT HẠN từ trước (Chống hoàn vé trùng lặp 2 lần)
            if (booking.status === 'CANCELLED' || booking.status === 'EXPIRED') {
                throw new AppError(`Đơn hàng #${bookingId} đã ở trạng thái ${booking.status}, không thể thay đổi thêm!`, 400);
            }

            // C. Nếu Operator chuyển trạng thái sang CANCELLED hoặc EXPIRED -> Tiến hành hoàn lại vé vào kho nguyên tử
            if (status === 'CANCELLED' || status === 'EXPIRED') {
                for (const item of booking.items) {
                    await tx.ticketCategory.update({
                        where: { id: item.ticketCategoryId },
                        data: {
                            availableQuantity: {
                                increment: item.quantity
                            }
                        }
                    });
                }
            }

            // D. Cập nhật trạng thái Booking mới
            const updatedBooking = await tx.booking.update({
                where: { id: bookingId },
                data: { status }
            });

            return updatedBooking;
        });

        res.status(200).json({
            success: true,
            message: (status === 'CANCELLED' || status === 'EXPIRED')
                ? `Đã chuyển đơn hàng #${bookingId} sang ${status} và hoàn trả số lượng vé lại vào kho!`
                : `Cập nhật trạng thái Đơn hàng #${bookingId} thành ${status} thành công!`,
            data: result
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createBooking,
    getMyBookings,
    getOperatorBookings,
    updateBookingStatus
};
