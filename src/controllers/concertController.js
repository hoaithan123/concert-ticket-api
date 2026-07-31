const prisma = require("../utils/prisma");
const AppError = require("../utils/AppError");

// 1. Customer: Lấy danh sách Concert đang diễn ra (PUBLISHED)
const getConcerts = async (req, res, next) => {
    try {
        const concerts = await prisma.concert.findMany({
            where: { status: "PUBLISHED" },
            include: {
                ticketCategories: {
                    select: {
                        id: true,
                        name: true,
                        price: true,
                        availableQuantity: true
                    }
                }
            },
            orderBy: { eventDate: "asc" }
        });

        res.status(200).json({
            success: true,
            results: concerts.length,
            data: concerts
        });
    } catch (error) {
        next(error);
    }
};

// 2. Customer: Lấy chi tiết 1 Concert
const getConcertById = async (req, res, next) => {
    try {
        const { id } = req.params;
        const concert = await prisma.concert.findUnique({
            where: { id: parseInt(id) },
            include: {
                ticketCategories: true
            }
        });

        if (!concert) {
            return next(new AppError("Không tìm thấy sự kiện concert này!", 404));
        }

        res.status(200).json({
            success: true,
            data: concert
        });
    } catch (error) {
        next(error);
    }
};

// 3. Operator Dashboard: Tạo Concert mới kèm theo các hạng vé
const createConcert = async (req, res, next) => {
    try {
        const { title, description, location, eventDate, ticketCategories } = req.body;

        const newConcert = await prisma.concert.create({
            data: {
                title,
                description,
                location,
                eventDate: new Date(eventDate),
                status: "PUBLISHED",
                ticketCategories: {
                    create: ticketCategories.map(cat => ({
                        name: cat.name,
                        price: cat.price,
                        totalQuantity: cat.totalQuantity,
                        availableQuantity: cat.totalQuantity
                    }))
                }
            },
            include: {
                ticketCategories: true
            }
        });

        res.status(201).json({
            success: true,
            message: "Tạo sự kiện Concert thành công trên Dashboard!",
            data: newConcert
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getConcerts,
    getConcertById,
    createConcert
};
