const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../utils/prisma");
const AppError = require("../utils/AppError");

const signToken = (id, role) => {
    return jwt.sign({ id, role }, process.env.JWT_SECRET, {
        expiresIn: "7d"
    });
};

const register = async (req, res, next) => {
    try {
        const { email, password, fullName } = req.body;

        // 1. Kiểm tra email tồn tại
        const existingUser = await prisma.user.findUnique({
            where: { email }
        });

        if (existingUser) {
            return next(new AppError("Email này đã được sử dụng!", 400));
        }

        // 2. Băm mật khẩu
        const hashedPassword = await bcrypt.hash(password, 10);

        // 3. Tạo User
        const newUser = await prisma.user.create({
            data: {
                email,
                password: hashedPassword,
                fullName,
                role: 'CUSTOMER'
            }
        });

        // 4. Tạo Token
        const token = signToken(newUser.id, newUser.role);

        res.status(201).json({
            success: true,
            message: "Đăng ký tài khoản thành công!",
            token,
            data: {
                id: newUser.id,
                email: newUser.email,
                fullName: newUser.fullName,
                role: newUser.role
            }
        });
    } catch (error) {
        next(error);
    }
};

const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        // 1. Tìm user
        const user = await prisma.user.findUnique({
            where: { email }
        });

        if (!user) {
            return next(new AppError("Email hoặc mật khẩu không chính xác!", 401));
        }

        // 2. Khớp mật khẩu
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return next(new AppError("Email hoặc mật khẩu không chính xác!", 401));
        }

        // 3. Trả về Token
        const token = signToken(user.id, user.role);

        res.status(200).json({
            success: true,
            message: "Đăng nhập thành công!",
            token,
            data: {
                id: user.id,
                email: user.email,
                fullName: user.fullName,
                role: user.role
            }
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    register,
    login
};
