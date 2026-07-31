class AppError extends Error {
    constructor(message, statusCode) {
        super(message);
        this.statusCode = statusCode;
        this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
        this.isOperational = true; // Đóng dấu lỗi nghiệp vụ an toàn

        Error.captureStackTrace(this, this.constructor);
    }
}

module.exports = AppError;
