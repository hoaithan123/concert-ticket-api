const cron = require('node-cron');
const prisma = require('../utils/prisma');

// Hàm quét và thu hồi các đơn đặt vé giữ chỗ quá hạn (quá 15 phút chưa thanh toán)
const cleanupExpiredBookings = async () => {
    try {
        // 1. Tính mốc thời gian hết hạn (15 phút trước)
        const expirationTime = new Date(Date.now() - 15 * 60 * 1000);

        // 2. Tìm tất cả các Booking đang ở trạng thái PENDING nhưng tạo trước mốc 15 phút
        const expiredBookings = await prisma.booking.findMany({
            where: {
                status: 'PENDING',
                createdAt: {
                    lte: expirationTime // Nhỏ hơn hoặc bằng mốc 15 phút trước
                }
            },
            include: {
                items: true
            }
        });

        if (expiredBookings.length === 0) return;

        console.log(`[Cron Job Cleanup] Phát hiện ${expiredBookings.length} đơn giữ chỗ quá hạn 15 phút. Đang xử lý hoàn vé...`);

        // 3. Duyệt qua từng đơn quá hạn để thu hồi vé và đổi trạng thái
        for (const booking of expiredBookings) {
            await prisma.$transaction(async (tx) => {
                // A. Chuyển trạng thái đơn thành EXPIRED
                await tx.booking.update({
                    where: { id: booking.id },
                    data: { status: 'EXPIRED' }
                });

                // B. Hoàn trả lại số lượng vé khả dụng (availableQuantity) vào kho
                for (const item of booking.items) {
                    await tx.ticketCategory.update({
                        where: { id: item.ticketCategoryId },
                        data: {
                            availableQuantity: {
                                increment: item.quantity // Cộng trả vé lại kho nguyên tử
                            }
                        }
                    });
                }
            });

            console.log(`[Cron Job Cleanup] ✅ Đã hoàn trả vé cho Đơn hàng #${booking.id} (${booking.bookingCode}) -> Chuyển thành EXPIRED`);
        }

    } catch (error) {
        console.error('[Cron Job Cleanup Error] Lỗi khi xử lý thu hồi vé quá hạn:', error);
    }
};

// Khởi chạy Cron Job quét định kỳ mỗi 1 phút một lần
const startBookingCleanupJob = () => {
    // Cú pháp '* * * * *' = Mỗi 1 phút chạy 1 lần
    cron.schedule('* * * * *', async () => {
        await cleanupExpiredBookings();
    });
    console.log('⏰ Bộ dọn dẹp đơn quá hạn & Thu hồi vé tự động (Auto Release Tickets) đã được khởi động!');
};

module.exports = {
    startBookingCleanupJob
};
