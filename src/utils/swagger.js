const swaggerUi = require('swagger-ui-express');

const swaggerDocument = {
    openapi: '3.0.0',
    info: {
        title: 'Concert Ticket Booking Platform API (GEEK Up Assignment)',
        version: '1.0.0',
        description: 'Hệ thống REST API cho nền tảng Đặt vé Concert trực tuyến – Tích hợp cơ chế chống Overselling, Idempotency & Operator Dashboard.'
    },
    servers: [
        {
            url: 'http://localhost:5000',
            description: 'Local Development Server'
        }
    ],
    components: {
        securitySchemes: {
            BearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
                description: 'Nhập mã JWT Token để truy cập các API.'
            }
        }
    },
    paths: {
        '/api/auth/register': {
            post: {
                summary: 'Đăng ký tài khoản khách hàng mới',
                tags: ['Authentication'],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    email: { type: 'string', example: 'customer@example.com' },
                                    password: { type: 'string', example: '123456' },
                                    fullName: { type: 'string', example: 'Phan Hoài Thân' }
                                }
                            }
                        }
                    }
                },
                responses: { 201: { description: 'Đăng ký thành công.' } }
            }
        },
        '/api/auth/login': {
            post: {
                summary: 'Đăng nhập (Customer hoặc Operator)',
                tags: ['Authentication'],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    email: { type: 'string', example: 'customer@example.com' },
                                    password: { type: 'string', example: '123456' }
                                }
                            }
                        }
                    }
                },
                responses: { 200: { description: 'Đăng nhập thành công, nhận Token.' } }
            }
        },
        '/api/concerts': {
            get: {
                summary: 'Customer: Xem danh sách Concert đang mở bán',
                tags: ['Customer - Concerts'],
                responses: { 200: { description: 'Thành công.' } }
            },
            post: {
                summary: 'Operator Dashboard: Tạo Concert mới',
                tags: ['Operator Dashboard'],
                security: [{ BearerAuth: [] }],
                responses: { 201: { description: 'Tạo thành công.' } }
            }
        },
        '/api/bookings': {
            post: {
                summary: 'Customer: Đặt vé Concert (Chống Overselling & Retry trùng)',
                tags: ['Customer - Bookings'],
                security: [{ BearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    ticketCategoryId: { type: 'integer', example: 1 },
                                    quantity: { type: 'integer', example: 2 },
                                    voucherCode: { type: 'string', example: 'FLASH20' },
                                    idempotencyKey: { type: 'string', example: 'REQ-UUID-88991' }
                                }
                            }
                        }
                    }
                },
                responses: { 201: { description: 'Giữ chỗ thành công.' }, 400: { description: 'Hết vé hoặc voucher không hợp lệ.' } }
            }
        },
        '/api/bookings/my-bookings': {
            get: {
                summary: 'Customer: Xem danh sách vé đã đặt của tôi',
                tags: ['Customer - Bookings'],
                security: [{ BearerAuth: [] }],
                responses: { 200: { description: 'Thành công.' } }
            }
        },
        '/api/bookings/operator/all': {
            get: {
                summary: 'Operator Dashboard: Xem toàn bộ đơn đặt vé trong hệ thống',
                tags: ['Operator Dashboard'],
                security: [{ BearerAuth: [] }],
                responses: { 200: { description: 'Thành công.' } }
            }
        }
    }
};

const setupSwagger = (app) => {
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
};

module.exports = setupSwagger;
