require("dotenv").config();
const app = require("./app");
const { startBookingCleanupJob } = require("./services/cronService");

const PORT = process.env.PORT || 5000;

// 1. Kích hoạt Đồng hồ chạy ngầm tự động thu hồi vé quá hạn
startBookingCleanupJob();

// 2. Lắng nghe Server
app.listen(PORT, () => {
    console.log(`🚀 Concert Ticket Booking API Server đang chạy thành công trên cổng ${PORT}!`);
    console.log(`📄 Tài liệu Swagger UI khả dụng tại: http://localhost:${PORT}/api-docs`);
});
