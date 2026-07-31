# 📐 System & Database Design Document
**Project:** Concert Ticket Booking Platform API (GEEK Up Assignment)  
**Author:** Phan Hoai Than (phanhoaithan1@gmail.com)  

---

## 1. Overall System Architecture & Tech Stack

Hệ thống được thiết kế theo chuẩn **Clean Layered Architecture (Phân tầng sạch sẽ)** gồm 4 tầng phân tách trách nhiệm rõ ràng:

```
[ Client Request (Customer / Operator) ]
                   │
                   ▼
┌─────────────────────────────────────────────────────────────┐
│ 1. Express.js Routes & Presentation Layer                   │
│    ├── OpenSwagger UI Documentation (/api-docs)              │
│    └── Endpoint Mapping & HTTP Response Formatting          │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│ 2. Security & Validation Layer (Middlewares)                │
│    ├── JWT Authentication & Role-Based Access Control (RBAC)│
│    ├── Joi Payload Input Validation                         │
│    └── Centralized Error Handling (AppError)                │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│ 3. Business Logic & Transaction Layer (Controllers/Services)│
│    ├── Atomic Reservation Engine (Anti-Overselling)          │
│    ├── Idempotency Key Processor (Anti-Duplicate Retry)     │
│    ├── Voucher Discount Processor                           │
│    └── Auto Release Expired Tickets Cron Job                │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│ 4. Data Layer (MySQL Database via Prisma ORM)               │
│    ├── Atomic Decrement & Guard Conditions (available_qty)  │
│    └── InnoDB Row-Level Locking Engine                      │
└──────────────────────────┬──────────────────────────────────┘
```

### Lý do lựa chọn công nghệ:
- **Node.js / Express.js v5:** Mô hình sự kiện bất đồng bộ (Non-blocking I/O Event Loop) cực kỳ tối ưu cho các hệ thống Web I/O Intensive như bán vé.
- **Prisma ORM v5.22:** Hỗ trợ Type-Safe queries, phòng chống SQL Injection 100%, tích hợp sẵn `$transaction` nguyên tử.
- **MySQL v8.0 (InnoDB Engine):** Hỗ trợ chuẩn ACID Transaction và Row-Level Locking (Khóa dòng nguyên tử), cốt lõi để triệt hạ hiện tượng Race Condition khi mua vé.

---

## 2. Entity Relationship Diagram (ERD)

```
┌────────────────────────────────┐       ┌────────────────────────────────┐       ┌────────────────────────────────┐
│             users              │       │            concerts            │       │       ticket_categories        │
├────────────────────────────────┤       ├────────────────────────────────┤       ├────────────────────────────────┤
│ id: Int (PK, Auto)             │       │ id: Int (PK, Auto)             │       │ id: Int (PK, Auto)             │
│ email: String (Unique)         │       │ title: String                  │──1:N─▶│ concert_id: Int (FK)         │
│ password: String (Hashed)      │──1:N─▶│ description: Text              │       │ name: String (VIP/Standard)    │
│ full_name: String              │       │ location: String               │       │ price: Decimal(10,2)           │
│ role: Enum(CUSTOMER, OPERATOR) │       │ event_date: DateTime           │       │ total_quantity: Int            │
│ created_at: DateTime           │       │ status: Enum(PUBLISHED, ...)   │       │ available_quantity: Int        │
└────────────────────────────────┘       └────────────────────────────────┘       └────────────────────────────────┘
                 │                                                                                │
                1:N                                                                              1:N
                 │                                                                                │
                 ▼                                                                                ▼
┌────────────────────────────────┐       ┌────────────────────────────────┐       ┌────────────────────────────────┐
│            vouchers            │       │            bookings            │       │         booking_items          │
├────────────────────────────────┤       ├────────────────────────────────┤       ├────────────────────────────────┤
│ id: Int (PK, Auto)             │       │ id: Int (PK, Auto)             │       │ id: Int (PK, Auto)             │
│ code: String (Unique)          │──1:N─▶│ booking_code: String (Unique)  │──1:N─▶│ booking_id: Int (FK)           │
│ discount_type: Enum            │       │ user_id: Int (FK)              │       │ ticket_category_id: Int (FK)   │
│ discount_value: Decimal(10,2)  │       │ voucher_id: Int? (FK)          │       │ quantity: Int                  │
│ usage_limit: Int               │       │ idempotency_key: String? (Uniq)│       │ unit_price: Decimal(10,2)      │
│ used_count: Int                │       │ status: Enum(PENDING, PAID...) │       │ total_price: Decimal(10,2)     │
└────────────────────────────────┘       └────────────────────────────────┘       └────────────────────────────────┘
```

### Chi tiết các quyết định thiết kế Database:
1. **Tách `total_quantity` và `available_quantity`:** 
   - `total_quantity`: Tổng số vé phát hành ban đầu (cố định).
   - `available_quantity`: Số lượng vé thực tế **còn lại** trong kho. Trừ trực tiếp tại đĩa cứng MySQL khi có giao dịch mới để chống Overselling.
2. **Quyết định về cờ Locking (Optimistic Locking vs Atomic Conditional Update):**
   - Ban đầu em có cân nhắc dùng Optimistic Locking bằng cột `version`. Tuy nhiên, em quyết định chọn phương pháp **Atomic Conditional Update (`WHERE available_quantity >= qty`)** vì tận dụng trực tiếp Row-Level Locking có sẵn của MySQL InnoDB, giúp xử lý nguyên tử trong 1 câu lệnh duy nhất mà không cần thêm round-trip đọc `version` trước khi update.
3. **Bảng trung gian `booking_items`:**
   - Cho phép một đơn hàng (`Booking`) mở rộng mua được nhiều loại vé hoặc chi tiết hóa lịch sử giao dịch mà không làm biến dạng bảng đơn hàng chính.
4. **Cột `idempotency_key` mang thuộc tính `Unique`:**
   - Đảm bảo ở cấp độ Database không bao giờ lưu trùng 2 đơn hàng có cùng dấu vân tay nút bấm `idempotencyKey`.

---

## 3. Sequence Diagram (Luồng Đặt vé Chống Oversell & Duplicate)

```
[ Client ]             [ Express Route ]          [ Booking Controller ]        [ MySQL Database ]
    │                         │                             │                            │
    │── 1. POST /api/bookings ──▶                           │                            │
    │   (Token, ticketId, qty,│                             │                            │
    │    idempotencyKey)      │                             │                            │
    │                         │── 2. Protect & Validate ───▶│                            │
    │                         │   (Pass Joi & JWT Check)    │                            │
    │                         │                             │── 3. Check idempotencyKey ─▶│
    │                         │                             │   in bookings table        │
    │                         │                             │◀── 4. Key Exists? ─────────│
    │                         │                             │                            │
    │                         │   [ IF EXISTS ]: Return 200 OK (Duplicate Handled)       │
    │                         │                             │                            │
    │                         │   [ IF NOT EXISTS ]:        │                            │
    │                         │   Start $transaction ──────▶│                            │
    │                         │                             │── 5. UPDATE ticket_categories
    │                         │                             │      WHERE id = ticketId   │
    │                         │                             │      AND available >= qty  │
    │                         │                             │      SET available = avail - qty
    │                         │                             │                            │
    │                         │                             │◀── 6. count === 0 ? ───────│
    │                         │                             │                            │
    │                         │   [ IF COUNT === 0 ]: Throw 400 Bad Request (HẾT VÉ / ROLLBACK)
    │                         │                             │                            │
    │                         │   [ IF COUNT === 1 ]:       │                            │
    │                         │   Check Voucher & Calc ────▶│── 7. INSERT into bookings  │
    │                         │   Total Amount              │   & booking_items          │
    │                         │                             │◀── 8. COMMIT Transaction ──│
    │◀── 9. Return 201 Created (Booking Success) ───────────│                            │
```

---

## 4. Giải pháp Chi tiết cho 4 Rủi ro Kỹ thuật (4 Concerns)

### 4.1. Overselling Tickets (Bán vượt quá số lượng vé)
- **Giải pháp:** Sử dụng **Atomic Update với Guard Condition** trực tiếp trong MySQL InnoDB:
  `UPDATE ticket_categories SET available_quantity = available_quantity - qty WHERE id = ticketId AND available_quantity >= qty;`
- **Kiểm chứng thực tế:** Cơ chế này đã được kiểm chứng trực tiếp bằng **Integration Test 5 trong file `tests/booking.test.js`** (Gửi 20 request đồng thời bằng `Promise.all` tranh 5 vé VIP -> Kết quả: ĐÚNG 5 request mua thành công `201`, 15 request bị từ chối `400`, số vé còn lại bằng đúng `0`).

### 4.2. Duplicate Bookings (Đặt trùng do Retry nút bấm)
- **Giải pháp:** Áp dụng **Idempotency Key Pattern**. 
- Client đính kèm chuỗi UUID `idempotencyKey`. Server kiểm tra trước trong DB: Nếu key đã tồn tại -> Trả về kết quả của đơn hàng trước đó ngay lập tức (`HTTP 200 OK`) mà không trừ vé hay tạo đơn mới.

### 4.3. Promotional Voucher Abuse (Lạm dụng mã giảm giá)
- **Giải pháp:** Kiểm tra 4 điều kiện an toàn (`isActive`, `expiresAt`, `usedCount < usageLimit`, `minOrderValue`) **bên trong cùng Transaction mua vé**. Tăng `usedCount` nguyên tử bằng `increment: 1`.

### 4.4. System Instability & Failure Handling (Hệ thống không ổn định & Thất thoát vé)
- **Hoàn vé tự động khi Hủy đơn (Refund on Cancel):** Khi Operator đổi trạng thái đơn sang `CANCELLED`, hệ thống mở Transaction đổi status và dùng `increment: quantity` cộng trả vé nguyên tử về kho.
- **Tự động nhả vé quá hạn (Auto Release Expired Tickets):** Cron Job ngầm quét 1 phút/lần thu hồi các đơn `PENDING` quá 15 phút chưa thanh toán, đổi sang `EXPIRED` và cộng lại vé vào kho.

---

## 5. Technical Trade-off Decisions (Đánh đổi Kỹ thuật)

> **Lưu ý kiểm chứng:** Cơ chế Atomic Conditional Update đã được chứng minh không xảy ra Oversell thông qua test case concurrency (`Promise.all`). Tuy nhiên, dự án chưa thực hiện Load Test thực tế bằng công cụ như k6/JMeter ở quy mô 300-500 req/phút; đây là giới hạn cần thử nghiệm thêm khi triển khai môi trường Production thật.

| Phương án Kỹ thuật | Lý do Lựa chọn cho Bài Test | Trade-off (Mặt đánh đổi) | Phương án Nâng cấp (Scalability 100k req/sec) |
|---|---|---|---|
| **MySQL InnoDB Atomic Update** | Đơn giản, an toàn dữ liệu, chống Oversell hiệu quả cho quy mô nhỏ/trung bình | Đọc/Ghi đĩa cứng MySQL có giới hạn Connection Pool | Nâng cấp sang **Redis In-Memory Counter (`DECRBY`)** trên RAM (< 2ms) |
| **Đồng bộ Transaction** | Đảm bảo tính toàn vẹn dữ liệu tức thì (Strong Consistency) | Client phải đợi ghi đĩa DB mới nhận được response | Nâng cấp sang **Message Queue (RabbitMQ / Kafka)** xử lý ghi DB bất đồng bộ |
| **Node-Cron Service** | Gọn nhẹ, chạy sẵn trong cùng Process Node.js | Nếu Server restart, timer chạy ngầm có thể gián đoạn | Nâng cấp sang **Redis BullMQ / Distributed Job Scheduler** độc lập |
