import bcrypt from "bcryptjs";
import { env } from "../env";
import { prisma } from "./prisma";

// Yangi hosting bazasi bo'sh bo'lsa, birinchi ishga tushganda superadmin, hisoblar va kategoriyalarni yaratadi
export async function ensureBootstrap() {
  const adminCount = await prisma.admin.count();
  if (adminCount === 0 && env.ADMIN_PASSWORD) {
    const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 10);
    await prisma.admin.create({
      data: {
        login: env.ADMIN_LOGIN,
        passwordHash,
        role: "SUPERADMIN",
      },
    });
    console.log(`Boshlang'ich superadmin yaratildi: ${env.ADMIN_LOGIN}`);
  }

  const accountCount = await prisma.account.count();
  if (accountCount === 0) {
    await prisma.account.createMany({
      data: [
        { name: "Naqd kassa", type: "CASH", paymentMethod: "CASH" },
        { name: "Karta", type: "CARD", paymentMethod: "CARD" },
        { name: "Bank hisobi", type: "BANK", paymentMethod: "TRANSFER" },
      ],
      skipDuplicates: true,
    });
  }

  const categoryCount = await prisma.category.count();
  if (categoryCount === 0) {
    await prisma.category.createMany({
      data: [
        { name: "Xizmat tushumi", kind: "INCOME" },
        { name: "Boshqa kirim", kind: "INCOME" },
        { name: "Kommunal", kind: "EXPENSE" },
        { name: "Internet", kind: "EXPENSE" },
        { name: "Jihoz va ta'mirlash", kind: "EXPENSE" },
        { name: "Reklama", kind: "EXPENSE" },
        { name: "Soliq", kind: "EXPENSE" },
        { name: "Egasi uchun", kind: "EXPENSE" },
        { name: "Boshqa chiqim", kind: "EXPENSE" },
      ],
      skipDuplicates: true,
    });
  }
}
