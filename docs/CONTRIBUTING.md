# 🛠️ Coding Guidelines & Developer Conventions
**Project:** Concert Ticket Booking Platform API (GEEK Up Assignment)  

---

## 1. Project Directory Structure

Cấu trúc dự án được tổ chức phân tầng rõ ràng theo vai trò:

```
src/
├── controllers/          # Tầng xử lý Business Logic chính & Response
│   ├── authController.js
│   ├── concertController.js
│   └── bookingController.js
├── middlewares/          # Tầng gác cổng kiểm tra & Xử lý lỗi
│   ├── authMiddleware.js       # Xác thực JWT & Phân quyền Role (RBAC)
│   ├── errorMiddleware.js      # Centralized Error Handler
│   └── validationMiddleware.js  # Kiểm định dữ liệu đầu vào (Joi)
├── routes/               # Tầng định tuyến API Endpoints
│   ├── authRoutes.js
│   ├── concertRoutes.js
│   └── bookingRoutes.js
├── services/             # Tầng chạy dịch vụ ngầm (Cron Jobs)
│   └── cronService.js
├── utils/                # Các công cụ dùng chung (Helpers)
│   ├── AppError.js             # Operational Error Class
│   ├── prisma.js               # Singleton Prisma Client
│   └── swagger.js              # Swagger API Docs
├── app.js                # Khởi tạo Express App & Gắn Middlewares
└── server.js             # Entry point khởi chạy HTTP Server & Cron Jobs
```

---

## 2. Step-by-Step Guide: How to Code a New API Endpoint

Khi bạn muốn thêm một API mới vào hệ thống (Ví dụ: `POST /api/vouchers` để Operator tạo mã giảm giá mới), hãy làm đúng theo **4 bước quy chuẩn** sau:

### Bước 1: Định nghĩa Quy tắc Kiểm định Dữ liệu (Validation Schema)
Mở file `src/middlewares/validationMiddleware.js`, viết bộ quy tắc Joi:

```javascript
const createVoucherSchema = Joi.object({
    code: Joi.string().required(),
    discountType: Joi.string().valid('PERCENTAGE', 'FIXED_AMOUNT').required(),
    discountValue: Joi.number().positive().required(),
    usageLimit: Joi.number().integer().positive().required(),
    expiresAt: Joi.date().iso().required()
});

module.exports = {
    // ...
    validateCreateVoucher: validateRequest(createVoucherSchema)
};
```

### Bước 2: Viết Hàm Xử lý Nghiệp vụ (Controller)
Tạo hoặc mở file controller tương ứng (Ví dụ `src/controllers/voucherController.js`), nhớ bọc trong khối `try-catch` và dùng `AppError`:

```javascript
const createVoucher = async (req, res, next) => {
    try {
        const newVoucher = await prisma.voucher.create({ data: req.body });
        res.status(201).json({
            success: true,
            data: newVoucher
        });
    } catch (error) {
        next(error); // Chuyển lỗi xuống errorMiddleware xử lý
    }
};
```

### Bước 3: Định tuyến Route & Gắn Middlewares Protection
Mở hoặc tạo file route tương ứng trong `src/routes/`, gắn middleware bảo vệ:

```javascript
const express = require('express');
const { protect, restrictTo } = require('../middlewares/authMiddleware');
const { validateCreateVoucher } = require('../middlewares/validationMiddleware');

const router = express.Router();

router.post('/', protect, restrictTo('OPERATOR', 'ADMIN'), validateCreateVoucher, createVoucher);

module.exports = router;
```

### Bước 4: Đăng ký Route mới vào `src/app.js`

```javascript
const voucherRoutes = require('./routes/voucherRoutes');
app.use('/api/vouchers', voucherRoutes);
```

---

## 3. Coding Conventions & Best Practices

1. **Naming Conventions:**
   - Variables & Functions: Dùng **camelCase** (Ví dụ: `bookingCode`, `createBooking`).
   - Files & Folders: Dùng **camelCase** hoặc **kebab-case** (Ví dụ: `authController.js`, `errorMiddleware.js`).
   - Database Tables & Columns: Dùng **snake_case** trong MySQL (Ví dụ: `ticket_categories`, `available_quantity`).
2. **Error Handling Convention:**
   - Không được `res.status(400).send()` trực tiếp trong Controller.
   - Luôn luôn dùng `return next(new AppError("Thông báo lỗi tiếng Việt", statusCode))` để luồng lỗi đi qua `errorMiddleware.js` tập trung.
3. **Response Standard Format:**
   - Thành công: `{ success: true, message?: "...", data: { ... } }`
   - Thất bại: `{ success: false, status: "fail/error", message: "..." }`

---

## 4. How to Run Automated Unit / Integration Tests

Dự án sử dụng **Jest** kết hợp **Supertest** để kiểm thử tự động.

### Lệnh chạy Test:

```bash
# Chạy toàn bộ test suites
npm run test
```

### Cấu trúc file Test:
Các file test được đặt trong thư mục `tests/` (Ví dụ: `tests/booking.test.js`). 
Mỗi test case được viết trong một khối `it(...)` rõ ràng:

- `beforeAll(...)`: Chuẩn bị dữ liệu mẫu và lấy Token đăng nhập.
- `afterAll(...)`: Dọn dẹp dữ liệu rác đã tạo ra trong quá trình test.
