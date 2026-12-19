import bcrypt from "bcryptjs";
import { env } from "../env";
import { prisma } from "./prisma";

type SeedDb = Pick<typeof prisma, "account" | "category" | "service">;

// Har bir yangi foydalanuvchi uchun toza boshlang'ich hisoblar, kategoriyalar va asosiy xizmatlarni yaratadi
export async function seedAdminDefaults(db: SeedDb, adminId: number) {
  await db.account.createMany({
    data: [
      { adminId, name: "Naqd kassa", type: "CASH", paymentMethod: "CASH" },
      { adminId, name: "Karta", type: "CARD", paymentMethod: "CARD" },
      { adminId, name: "Bank hisobi", type: "BANK", paymentMethod: "TRANSFER" },
    ],
    skipDuplicates: true,
  });

  await db.category.createMany({
    data: [
      { adminId, name: "Xizmat tushumi", kind: "INCOME" },
      { adminId, name: "Boshqa kirim", kind: "INCOME" },
      { adminId, name: "Kommunal", kind: "EXPENSE" },
      { adminId, name: "Internet", kind: "EXPENSE" },
      { adminId, name: "Jihoz va ta'mirlash", kind: "EXPENSE" },
      { adminId, name: "Reklama", kind: "EXPENSE" },
      { adminId, name: "Soliq", kind: "EXPENSE" },
      { adminId, name: "Egasi uchun", kind: "EXPENSE" },
      { adminId, name: "Boshqa chiqim", kind: "EXPENSE" },
    ],
    skipDuplicates: true,
  });

  await db.service.createMany({
    data: [
      { adminId, name: "Ovoz yozish", pricingType: "HOURLY", price: 100000 },
      { adminId, name: "Miksing", pricingType: "FIXED", price: 200000 },
      { adminId, name: "Mastering", pricingType: "FIXED", price: 150000 },
      { adminId, name: "Dublyaj", pricingType: "HOURLY", price: 120000 },
    ],
    skipDuplicates: true,
  });
}

// Yangi hosting bazasi bo'sh bo'lsa, birinchi ishga tushganda superadmin, hisoblar va kategoriyalarni yaratadi
export async function ensureBootstrap() {
  let firstAdmin = await prisma.admin.findFirst({ orderBy: { id: "asc" } });
  if (!firstAdmin && env.ADMIN_PASSWORD) {
    const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 10);
    firstAdmin = await prisma.admin.create({
      data: {
        login: env.ADMIN_LOGIN,
        passwordHash,
        role: "SUPERADMIN",
      },
    });
    console.log(`Boshlang'ich superadmin yaratildi: ${env.ADMIN_LOGIN}`);
  }

  if (firstAdmin) {
    const [accountCount, categoryCount] = await Promise.all([
      prisma.account.count({ where: { adminId: firstAdmin.id } }),
      prisma.category.count({ where: { adminId: firstAdmin.id } }),
    ]);
    if (accountCount === 0 || categoryCount === 0) {
      await seedAdminDefaults(prisma, firstAdmin.id);
    }
  }
}
