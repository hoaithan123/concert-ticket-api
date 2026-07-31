const express = require("express");
const bookingController = require("../controllers/bookingController");
const { protect, restrictTo } = require("../middlewares/authMiddleware");
const { validateCreateBooking } = require("../middlewares/validationMiddleware");

const router = express.Router();

// Bắt buộc tất cả API Booking phải Đăng nhập
router.use(protect);

// Customer Endpoints
router.post("/", validateCreateBooking, bookingController.createBooking);
router.get("/my-bookings", bookingController.getMyBookings);

// Operator Dashboard Endpoints
router.get("/operator/all", restrictTo("OPERATOR", "ADMIN"), bookingController.getOperatorBookings);
router.put("/operator/:id/status", restrictTo("OPERATOR", "ADMIN"), bookingController.updateBookingStatus);

module.exports = router;
