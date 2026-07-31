# 📝 Assumptions, Scope & System Limitations Document
**Project:** Concert Ticket Booking Platform API (GEEK Up Assignment)  

Tài liệu này công khai bạch bạch các **Giả định (Assumptions)**, **Phạm vi Tính năng Đã Hoàn Thành (What Have Done)** và **Những Giới Hạn / Chưa Làm (What Have NOT Done)** của hệ thống.

---

## A. Assumptions (Các Giả định Nghiệp vụ)

1. **Giả định về Trạng thái Đơn hàng (Booking States):**
   - Đơn hàng trải qua các trạng thái cốt lõi:
     - `PENDING`: Đã giữ chỗ thành công, đang chờ người dùng thanh toán (thời hạn 15 phút).
     - `PAID`: Đã xác nhận thanh toán thành công (duyệt thủ công trên Operator Dashboard).
     - `CANCELLED`: Đơn bị hủy (bởi Operator hoặc do nghi vấn gian lận). Số lượng vé được hoàn trả lại kho nguyên tử.
     - `EXPIRED`: Đơn quá hạn 15 phút chưa thanh toán. Cron Job ngầm tự động chuyển trạng thái và hoàn trả vé vào kho (hoặc Operator chuyển thủ công).
2. **Giả định về Thanh toán:**
   - Hệ thống chưa tích hợp cổng thanh toán trực tuyến thực tế (VNPay / MoMo / Stripe). Việc xác nhận thanh toán được thực hiện thông qua API cập nhật trạng thái của Operator Dashboard.
3. **Giả định về Quản lý Voucher:**
   - Hệ thống hỗ trợ nạp sẵn các chiến dịch Voucher mẫu thông qua file Seed data (`prisma/seed.js`) để tập trung tối đa thời gian xử lý bài toán Concurrency khi áp dụng Voucher.
4. **Giả định về số lượng loại vé trên mỗi đơn đặt (Single Category Booking):**
   - Để tối giản hóa payload và tối ưu hóa tốc độ xử lý Transaction dưới áp lực Flash Sale, mỗi lượt đặt đơn hàng (`Booking`) hiện tại hỗ trợ mua 1 hạng vé cụ thể với số lượng tùy chọn (tối đa 10 vé). Tuy nhiên, cấu trúc Database (bảng trung gian `booking_items` có quan hệ 1-N với `bookings`) đã được thiết kế sẵn sàng 100% để mở rộng cho phép mua nhiều loại vé khác nhau cùng lúc trong tương lai mà không cần thay đổi cấu trúc dữ liệu.

---

## B. What Have Done (Phạm vi Tính năng Đã Thực Hiện)

### 1. Customer-Facing Workflows
- ✅ **Browse Concerts (`GET /api/concerts`)**: Xem danh sách các đêm nhạc đang mở bán công khai (`PUBLISHED`), sắp xếp theo ngày diễn ra.
- ✅ **View Ticket Categories (`GET /api/concerts/:id`)**: Xem chi tiết hạng vé (VIP, Standard), đơn giá và số lượng vé khả dụng còn lại trong kho.
- ✅ **Reserve Tickets (`POST /api/bookings`)**: Đặt vé giữ chỗ tích hợp cơ chế **Anti-Overselling** (Atomic Update tại MySQL InnoDB) và **Idempotency Key Pattern** (Tự động catch mã lỗi `P2002` của Prisma để trả về `200 OK` khi có 2 request trùng key gửi đồng thời trong 1ms).
- ✅ **Apply Promotional Vouchers**: Áp dụng mã giảm giá (theo % hoặc số tiền cố định), kiểm tra điều kiện hạn dùng, lượt dùng và giá trị đơn tối thiểu bên trong Transaction.
- ✅ **Track Booking Status (`GET /api/bookings/my-bookings`)**: Xem lịch sử và trạng thái các đơn đặt vé của cá nhân (tích hợp chống tấn công IDOR).

### 2. Internal Operation Dashboard Workflows
- ✅ **Manage & Publish Concerts (`POST /api/concerts`)**: API dành riêng cho Operator/Admin để đăng bán đêm nhạc mới kèm các hạng vé.
- ✅ **Monitor Bookings (`GET /api/bookings/operator/all`)**: Giám sát toàn bộ danh sách đơn đặt vé của tất cả người dùng trong hệ thống.
- ✅ **Update Booking Status Manually (`PUT /api/bookings/operator/:id/status`)**: Duyệt trạng thái đơn vé thủ công. Khi chọn `CANCELLED` hoặc `EXPIRED`, hệ thống tự động chạy Transaction hoàn trả vé nguyên tử vào kho (kèm gác cổng chống hoàn vé trùng 2 lần).
- ✅ **Validate Ticket Availability**: Theo dõi chính xác số lượng vé khả dụng còn lại theo thời gian thực.

### 3. Engineering & Security Standards
- ✅ **JWT Authentication & RBAC**: Phân quyền nghiêm ngặt giữa `CUSTOMER` và `OPERATOR/ADMIN`.
- ✅ **Joi Input Validation**: Chặn đứng 100% dữ liệu rác, số lượng mua âm hoặc quá 10 vé từ cửa ngõ.
- ✅ **Centralized Error Handling**: Class `AppError` phân loại lỗi nghiệp vụ 400/401/404 và bảo vệ hệ thống không bị sập.
- ✅ **Automated Testing & Documentation**: Swagger UI tương tác (`/api-docs`), Postman Collection + Environment, Jest Integration Tests (5/5 test cases passed bao gồm Concurrency Test `Promise.all`).
- ✅ **Auto Release Expired Tickets**: Cron Job ngầm tự động thu hồi vé các đơn `PENDING` quá 15 phút.

---

## C. What Have NOT Done & Limitations (Những Giới hạn & Lý do Bỏ qua)

| Giới hạn / Tính năng Chưa làm | Lý do & Đánh đổi (Trade-off) |
|---|---|
| **Chưa tích hợp Rate Limiting ở tầng API (VD: express-rate-limit)** | Hiện tại hệ thống bảo vệ dữ liệu bằng Prisma Connection Pool và Transaction Isolation của MySQL. Chưa tích hợp Rate Limiting ở tầng ứng dụng để chặn các cuộc tấn công DDoS/Spam request quá lớn. |
| **Chưa tích hợp Cổng thanh toán thật (VNPay/Stripe)** | Ưu tiên thời gian 48h để tập trung hoàn thiện bài toán Concurrency (Anti-Overselling & Transaction). Giả lập xác nhận thanh toán qua Operator Dashboard API. |
| **Chưa làm API CRUD Voucher đầy đủ trên Dashboard** | Đề bài cho phép seed data Voucher. Hệ thống tập trung vào việc xử lý điều kiện và trừ lượt dùng Voucher nguyên tử trong Transaction khi đặt vé. |
| **Chưa có giao diện Frontend Web UI** | Cung cấp đầy đủ Swagger UI tương tác (`/api-docs`) và Postman Collection chuẩn đét để người chấm kiểm thử API làm việc trực quan. |
| **Giới hạn chịu tải của MySQL (khi > 10,000 req/sec)** | Ở lưu lượng 300-500 req/min, MySQL InnoDB chạy ổn định. Đã phân tích sẵn hướng nâng cấp sang Redis In-Memory Counter + Message Queue (RabbitMQ) trong file `DESIGN.md` khi nâng cấp hệ thống trong tương lai. |
