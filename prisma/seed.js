const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Đang khởi tạo dữ liệu mẫu (Seeding data)...');

    // 1. Tạo Mật khẩu băm
    const hashedPassword = await bcrypt.hash('123456', 10);

    // 2. Tạo User Mẫu
    const customer = await prisma.user.upsert({
        where: { email: 'customer@example.com' },
        update: {},
        create: {
            email: 'customer@example.com',
            password: hashedPassword,
            fullName: 'Phan Hoài Thân',
            role: 'CUSTOMER'
        }
    });

    const operator = await prisma.user.upsert({
        where: { email: 'operator@geekup.vn' },
        update: {},
        create: {
            email: 'operator@geekup.vn',
            password: hashedPassword,
            fullName: 'GEEK Up Operator',
            role: 'OPERATOR'
        }
    });

    console.log('✅ Đã tạo 2 Users mẫu (Customer & Operator)');

    // 3. Tạo Concert Mẫu
    const concert = await prisma.concert.create({
        data: {
            title: 'Sơn Tùng M-TP Sky Tour 2026 (Flash Sale Event)',
            description: 'Đêm nhạc bùng nổ nhất năm với số lượng vé giới hạn cực hot!',
            location: 'Sân vận động Quân khu 7, TP.HCM',
            eventDate: new Date('2026-08-15T19:00:00Z'),
            status: 'PUBLISHED',
            ticketCategories: {
                create: [
                    {
                        name: 'VIP Zone (Gần sân khấu)',
                        price: 2000000,
                        totalQuantity: 10,
                        availableQuantity: 10 // Chỉ có 10 vé VIP để test Flash Sale / Overselling
                    },
                    {
                        name: 'Standard Zone',
                        price: 800000,
                        totalQuantity: 100,
                        availableQuantity: 100
                    }
                ]
            }
        }
    });

    console.log(`✅ Đã tạo Concert mẫu: "${concert.title}" kèm 2 loại vé (VIP & Standard)`);

    // 4. Tạo Vouchers Mẫu
    await prisma.voucher.createMany({
        data: [
            {
                code: 'FLASH20',
                discountType: 'PERCENTAGE',
                discountValue: 20, // Giảm 20%
                minOrderValue: 500000,
                usageLimit: 5,
                usedCount: 0,
                expiresAt: new Date('2026-12-31T23:59:59Z'),
                isActive: true
            },
            {
                code: 'GEEKUP50K',
                discountType: 'FIXED_AMOUNT',
                discountValue: 50000, // Giảm 50.000 VNĐ
                minOrderValue: 200000,
                usageLimit: 10,
                usedCount: 0,
                expiresAt: new Date('2026-12-31T23:59:59Z'),
                isActive: true
            }
        ]
    });

    console.log('✅ Đã tạo 2 Vouchers mẫu (FLASH20 & GEEKUP50K)');
    console.log('🚀 Seed data hoàn tất thành công!');
}

main()
    .catch((e) => {
        console.error('❌ Lỗi khi seed data:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
