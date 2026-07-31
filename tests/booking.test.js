const request = require("supertest");
const app = require("../src/app");
const prisma = require("../src/utils/prisma");

describe("Concert Ticket Booking API Integration Tests", () => {
    let customerToken;
    let operatorToken;
    let vipTicketCategoryId;

    beforeAll(async () => {
        // 1. Khôi phục lại 10 vé VIP và reset lại lượt dùng Voucher FLASH20
        const category = await prisma.ticketCategory.findFirst({
            where: { name: { contains: "VIP" } }
        });
        vipTicketCategoryId = category.id;

        await prisma.ticketCategory.update({
            where: { id: vipTicketCategoryId },
            data: { availableQuantity: 10 }
        });

        await prisma.voucher.updateMany({
            where: { code: "FLASH20" },
            data: { usedCount: 0 }
        });

        // 2. Đăng nhập với tài khoản Customer mẫu đã seed
        const loginRes = await request(app)
            .post("/api/auth/login")
            .send({
                email: "customer@example.com",
                password: "123456"
            });
        customerToken = loginRes.body.token;

        // 3. Đăng nhập với tài khoản Operator mẫu đã seed
        const operatorLoginRes = await request(app)
            .post("/api/auth/login")
            .send({
                email: "operator@geekup.vn",
                password: "123456"
            });
        operatorToken = operatorLoginRes.body.token;
    });

    afterAll(async () => {
        // Dọn dẹp các booking sinh ra trong lúc test & khôi phục lại 10 vé VIP
        await prisma.booking.deleteMany({
            where: {
                user: { email: "customer@example.com" }
            }
        });
        await prisma.ticketCategory.update({
            where: { id: vipTicketCategoryId },
            data: { availableQuantity: 10 }
        });
        await prisma.voucher.updateMany({
            where: { code: "FLASH20" },
            data: { usedCount: 0 }
        });
        await prisma.$disconnect();
    });

    it("1. Đặt vé giữ chỗ thành công với mã giảm giá (201)", async () => {
        const res = await request(app)
            .post("/api/bookings")
            .set("Authorization", `Bearer ${customerToken}`)
            .send({
                ticketCategoryId: vipTicketCategoryId,
                quantity: 2,
                voucherCode: "FLASH20",
                idempotencyKey: "TEST-KEY-001"
            });

        expect(res.statusCode).toBe(201);
        expect(res.body.success).toBe(true);
        expect(res.body.data.items[0].quantity).toBe(2);
        expect(Number(res.body.data.discountAmount)).toBeGreaterThan(0);
    });

    it("2. Chống đặt trùng với Idempotency Key (200 - Trả về đơn cũ)", async () => {
        const res = await request(app)
            .post("/api/bookings")
            .set("Authorization", `Bearer ${customerToken}`)
            .send({
                ticketCategoryId: vipTicketCategoryId,
                quantity: 2,
                voucherCode: "FLASH20",
                idempotencyKey: "TEST-KEY-001"
            });

        expect(res.statusCode).toBe(200);
        expect(res.body.isDuplicateHandled).toBe(true);
    });

    it("3. Chống Overselling: Thất bại khi loại vé đã hết số lượng khả dụng (400)", async () => {
        // Mua hết 8 vé còn lại
        await request(app)
            .post("/api/bookings")
            .set("Authorization", `Bearer ${customerToken}`)
            .send({
                ticketCategoryId: vipTicketCategoryId,
                quantity: 8,
                idempotencyKey: "TEST-KEY-BUY-ALL-8"
            });

        // Báo mua tiếp 1 vé VIP nữa khi vé khả dụng = 0
        const resOversell = await request(app)
            .post("/api/bookings")
            .set("Authorization", `Bearer ${customerToken}`)
            .send({
                ticketCategoryId: vipTicketCategoryId,
                quantity: 1,
                idempotencyKey: "TEST-KEY-OVERSELL"
            });

        expect(resOversell.statusCode).toBe(400);
        expect(resOversell.body.success).toBe(false);
        expect(resOversell.body.message).toContain("đã hết hoặc không đủ");
    });

    it("4. Operator Hủy đơn hàng (CANCELLED) và tự động hoàn trả vé lại kho nguyên tử (200)", async () => {
        // Cộng tạm 2 vé VIP vào kho để tạo đơn mới test hủy
        await prisma.ticketCategory.update({
            where: { id: vipTicketCategoryId },
            data: { availableQuantity: 2 }
        });

        // 1. Tạo 1 booking mới mua 2 vé VIP
        const createRes = await request(app)
            .post("/api/bookings")
            .set("Authorization", `Bearer ${customerToken}`)
            .send({
                ticketCategoryId: vipTicketCategoryId,
                quantity: 2,
                idempotencyKey: "TEST-KEY-CANCEL-REFUND"
            });
        
        expect(createRes.statusCode).toBe(201);
        const bookingId = createRes.body.data.id;

        // 2. Operator gọi API hủy đơn này
        const cancelRes = await request(app)
            .put(`/api/bookings/operator/${bookingId}/status`)
            .set("Authorization", `Bearer ${operatorToken}`)
            .send({ status: "CANCELLED" });

        expect(cancelRes.statusCode).toBe(200);
        expect(cancelRes.body.message).toContain("hoàn trả số lượng vé lại vào kho");

        // 3. Kiểm tra vé trong Database xem đã được cộng hoàn lại 2 vé chưa
        const updatedCategory = await prisma.ticketCategory.findUnique({
            where: { id: vipTicketCategoryId }
        });
        expect(updatedCategory.availableQuantity).toBe(2);
    });

    it("5. 🔥 Concurrency Test Đỉnh Cao: 20 request gửi ĐỒNG THỜI (Promise.all) tranh 5 vé, đúng 5 vé mua thành công!", async () => {
        // Đặt lại số vé VIP khả dụng chính xác bằng 5 vé
        await prisma.ticketCategory.update({
            where: { id: vipTicketCategoryId },
            data: { availableQuantity: 5 }
        });

        // Tạo 20 requests mua vé gửi ĐỒNG THỜI CÙNG MỘT LÚC
        const requests = Array.from({ length: 20 }, (_, i) =>
            request(app)
                .post("/api/bookings")
                .set("Authorization", `Bearer ${customerToken}`)
                .send({
                    ticketCategoryId: vipTicketCategoryId,
                    quantity: 1,
                    idempotencyKey: `CONCURRENT-TEST-KEY-${i}`
                })
        );

        // Chạy đồng thời 20 requests qua Promise.all
        const results = await Promise.all(requests);

        const successCount = results.filter(r => r.statusCode === 201).length;
        const failCount = results.filter(r => r.statusCode === 400).length;

        // Kiểm tra kết quả: ĐÚNG 5 request thành công, 15 request còn lại bị chặn đứng!
        expect(successCount).toBe(5);
        expect(failCount).toBe(15);

        // Số vé còn lại trong DB bắt buộc phải bằng đúng 0 (không bị âm, không bị rò rỉ vé)
        const finalCategory = await prisma.ticketCategory.findUnique({
            where: { id: vipTicketCategoryId }
        });
        expect(finalCategory.availableQuantity).toBe(0);
    });
});
