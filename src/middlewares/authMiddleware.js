const jwt = require("jsonwebtoken");
const prisma = require("../utils/prisma");
const AppError = require("../utils/AppError");

// 1. Middleware kiểm tra đăng nhập (JWT Token)
const protect = async (req, res, next) => {
    try {
        let token;
        if (req.headers.authorization && req.headers.authorization.startsWith("Bearer ")) {
            token = req.headers.authorization.split(" ")[1];
        }

        if (!token) {
            return next(new AppError("Bạn chưa đăng nhập! Vui lòng gửi Token để truy cập.", 401));
        }

        // Giải mã token
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Kiểm tra xem User có còn tồn tại không
        const currentUser = await prisma.user.findUnique({
            where: { id: decoded.id }
        });

        if (!currentUser) {
            return next(new AppError("Tài khoản sở hữu Token này không còn tồn tại!", 401));
        }

        // Gán thông tin user vào req để các controller phía sau dùng
        req.user = currentUser;
        next();
    } catch (error) {
        if (error.name === "JsonWebTokenError") {
            return next(new AppError("Token không hợp lệ!", 401));
        }
        if (error.name === "TokenExpiredError") {
            return next(new AppError("Token đã hết hạn, vui lòng đăng nhập lại!", 401));
        }
        next(error);
    }
};

// 2. Middleware phân quyền (Role-Based Access Control)
const restrictTo = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return next(new AppError("Bạn không có quyền thực hiện thao tác này! Chi dành cho Operator/Admin.", 403));
        }
        next();
    };
};

module.exports = {
    protect,
    restrictTo
};
