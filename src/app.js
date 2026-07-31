const express = require("express");
const cors = require("cors");
const errorMiddleware = require("./middlewares/errorMiddleware");
const AppError = require("./utils/AppError");

const authRoutes = require("./routes/authRoutes");
const concertRoutes = require("./routes/concertRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const setupSwagger = require("./utils/swagger");

const app = express();

app.use(cors());
app.use(express.json());

// Tích hợp Swagger Documentation tại /api-docs
setupSwagger(app);

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/concerts", concertRoutes);
app.use("/api/bookings", bookingRoutes);

// Bắt các route không tồn tại (404 Not Found)
app.all(/(.*)/, (req, res, next) => {
    return next(new AppError(`Không tìm thấy đường dẫn ${req.originalUrl} trên máy chủ!`, 404));
});

// Centralized Error Handler Middleware
app.use(errorMiddleware);

module.exports = app;
