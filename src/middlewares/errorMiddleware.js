const AppError = require("../utils/AppError");

const errorMiddleware = (err, req, res, next) => {
    err.statusCode = err.statusCode || 500;
    err.status = err.status || 'error';

    // 1. Lỗi nghiệp vụ do chúng ta cố ý ném ra (AppError)
    if (err.isOperational) {
        return res.status(err.statusCode).json({
            success: false,
            status: err.status,
            message: err.message
        });
    }

    // 2. Lỗi cú pháp JSON body từ client gửi lên
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        return res.status(400).json({
            success: false,
            message: "Dữ liệu JSON gửi lên bị sai định dạng cú pháp!"
        });
    }

    // 3. Lỗi hệ thống không lường trước (Ghi log để lập trình viên debug)
    console.error('💥 ERROR UNHANDLED:', err);
    return res.status(500).json({
        success: false,
        status: 'error',
        message: 'Có lỗi xảy ra từ phía hệ thống, vui lòng thử lại sau!'
    });
};

module.exports = errorMiddleware;
