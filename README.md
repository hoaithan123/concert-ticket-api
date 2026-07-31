# 🎟️ Concert Ticket Booking Platform API

> **GEEK Up Backend Engineer Technical Assignment**  
> **Author:** Phan Hoai Than (phanhoaithan1@gmail.com)  

Một hệ thống RESTful API cho Nền tảng Đặt vé Concert Trực tuyến tích hợp giải pháp **Anti-Overselling** (Atomic Decrement tại MySQL InnoDB), **Anti-Duplicate Booking Retries** (Idempotency Key Pattern), **Auto Release Expired Tickets Cron Job** và **Internal Operation Dashboard APIs**.

---

## 📑 Core Submission Documents

Để phục vụ việc đánh giá toàn diện về tư duy kiến trúc và quy chuẩn thiết kế, hồ sơ nộp bài được sắp xếp gọn gàng trong thư mục **`docs/`** và **`postman/`**:

- 📄 **[docs/DESIGN.md](docs/DESIGN.md)**: System Architecture, ERD Diagram, Sequence Diagram luồng Đặt vé, Giải thích chi tiết 4 rủi ro kỹ thuật và Phân tích Trade-offs (Max-ping 100k req/sec Architecture).
- 📝 **[docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md)**: Danh sách Giả định (Assumptions), Tính năng Đã hoàn thành (What Done) và Giới hạn hệ thống (Limitations).
- 🛠️ **[docs/CONTRIBUTING.md](docs/CONTRIBUTING.md)**: Coding Conventions, Hướng dẫn chi tiết từng bước cách thêm 1 API mới và cách chạy Unit Tests.
- 🌐 **Interactive Swagger UI**: `http://localhost:5000/api-docs` (khi khởi chạy server local).
- 📮 **Postman Collection & Environment**: Nằm trong thư mục `postman/` (`postman/Concert_Ticket_API.postman_collection.json` & `postman/Concert_Ticket_API.postman_environment.json`).

---

## ⚡ Quick Start Guide (Hướng dẫn Setup & Chạy Local 1 Click)

### 1. Prerequisites (Yêu cầu Môi trường)
- **Node.js**: v18.0.0 trở lên
- **MySQL Server**: v8.0 trở lên (XAMPP / MySQL Workbench / Docker)

### 2. Step-by-Step Local Setup

**Bước 1: Clone Repository & Cài đặt Dependencies**
```bash
git clone https://github.com/hoaithan123/concert-ticket-api.git
cd concert-ticket-api
npm install
```

**Bước 2: Cấu hình Biến môi trường (.env)**
Tạo file `.env` từ file `.env.example` và điều chỉnh thông tin tài khoản MySQL của bạn:
```bash
cp .env.example .env
```
Nội dung file `.env`:
```env
DATABASE_URL="mysql://root:@localhost:3306/concert_ticket_db"
JWT_SECRET="concert_ticket_jwt_secret_key_2026_geekup"
PORT=5000
```

**Bước 3: Đồng bộ Database Schema & Bơm Dữ liệu mẫu (Seed Data)**
```bash
# Push Schema vào MySQL (Tự động tạo Database concert_ticket_db)
npx prisma db push

# Seed Dữ liệu mẫu (Tạo 2 Users mẫu, Concert Sơn Tùng M-TP, 10 vé VIP & Vouchers)
npx prisma db seed
```

**Bước 4: Khởi chạy Server**
```bash
# Running in Development mode
npm run dev

# Or Start Normal Mode
npm start
```

Server sẽ lắng nghe tại `http://localhost:5000`.  
Mở trình duyệt truy cập ngay trang tài liệu Swagger UI tương tác tại: **`http://localhost:5000/api-docs`**

---

## 🧪 Automated Testing (Kiểm thử Tự động)

Dự án tích hợp **Jest + Supertest** để tự động kiểm định 4 kịch bản cốt lõi:

```bash
npm run test
```

**Kết quả:**
```
 PASS  tests/booking.test.js
  Concert Ticket Booking API Integration Tests
    ✓ 1. Đặt vé giữ chỗ thành công với mã giảm giá (201 Created)
    ✓ 2. Chống đặt trùng với Idempotency Key (200 OK - Duplicate Handled)
    ✓ 3. Chống Overselling: Thất bại khi loại vé đã hết số lượng khả dụng (400 Bad Request)
    ✓ 4. Operator Hủy đơn hàng (CANCELLED) và tự động hoàn trả vé lại kho nguyên tử (200 OK)

Test Suites: 1 passed, 1 total
Tests:       4 passed, 4 total
```

---

## 🔑 Pre-seeded Accounts (Tài khoản Test sẵn)

| Role | Email | Mật khẩu | Mục đích sử dụng |
|---|---|---|---|
| **Customer** | `customer@example.com` | `123456` | Test xem Concert, Đặt giữ chỗ vé, Áp mã `FLASH20` |
| **Operator** | `operator@geekup.vn` | `123456` | Test Operator Dashboard, Xem toàn bộ Booking, Đổi status |
