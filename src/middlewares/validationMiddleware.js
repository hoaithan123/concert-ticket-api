const Joi = require('joi');
const AppError = require('../utils/AppError');

// 1. Schema Đăng ký
const registerSchema = Joi.object({
    email: Joi.string().email().required().messages({
        'string.email': 'Email không đúng định dạng!',
        'any.required': 'Vui lòng nhập Email!'
    }),
    password: Joi.string().min(6).required().messages({
        'string.min': 'Mật khẩu phải từ 6 ký tự trở lên!',
        'any.required': 'Vui lòng nhập Mật khẩu!'
    }),
    fullName: Joi.string().required().messages({
        'any.required': 'Vui lòng nhập Họ và tên!'
    })
});

// 2. Schema Đăng nhập
const loginSchema = Joi.object({
    email: Joi.string().email().required().messages({
        'string.email': 'Email không đúng định dạng!',
        'any.required': 'Vui lòng nhập Email!'
    }),
    password: Joi.string().required().messages({
        'any.required': 'Vui lòng nhập Mật khẩu!'
    })
});

// 3. Schema Đặt vé (Booking Ticket) - Cốt lõi
const createBookingSchema = Joi.object({
    ticketCategoryId: Joi.number().integer().positive().required().messages({
        'number.base': 'ID loại vé phải là một số hợp lệ!',
        'any.required': 'Vui lòng chọn loại vé muốn mua!'
    }),
    quantity: Joi.number().integer().min(1).max(10).required().messages({
        'number.min': 'Số lượng vé mua phải ít nhất là 1!',
        'number.max': 'Mỗi giao dịch chỉ được mua tối đa 10 vé!',
        'any.required': 'Vui lòng nhập số lượng vé!'
    }),
    voucherCode: Joi.string().optional().allow('', null),
    idempotencyKey: Joi.string().optional().allow('', null) // Mã chống mua trùng
});

// 4. Schema Tạo Concert (Dành cho Operator Dashboard)
const createConcertSchema = Joi.object({
    title: Joi.string().required(),
    description: Joi.string().optional(),
    location: Joi.string().required(),
    eventDate: Joi.date().iso().required(),
    ticketCategories: Joi.array().items(
        Joi.object({
            name: Joi.string().required(),
            price: Joi.number().positive().required(),
            totalQuantity: Joi.number().integer().positive().required()
        })
    ).min(1).required()
});

const validateRequest = (schema) => {
    return (req, res, next) => {
        const { error } = schema.validate(req.body, { abortEarly: false });
        if (error) {
            const errorMessage = error.details.map(detail => detail.message).join(', ');
            return next(new AppError(errorMessage, 400));
        }
        next();
    };
};

module.exports = {
    validateRegister: validateRequest(registerSchema),
    validateLogin: validateRequest(loginSchema),
    validateCreateBooking: validateRequest(createBookingSchema),
    validateCreateConcert: validateRequest(createConcertSchema)
};
