const express = require("express");
const concertController = require("../controllers/concertController");
const { protect, restrictTo } = require("../middlewares/authMiddleware");
const { validateCreateConcert } = require("../middlewares/validationMiddleware");

const router = express.Router();

// Public / Customer Endpoints
router.get("/", concertController.getConcerts);
router.get("/:id", concertController.getConcertById);

// Operator Dashboard Endpoints (Cần Đăng nhập + Role OPERATOR/ADMIN)
router.post("/", protect, restrictTo("OPERATOR", "ADMIN"), validateCreateConcert, concertController.createConcert);

module.exports = router;
