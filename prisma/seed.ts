import bcrypt from "bcryptjs";
import { env } from "../src/env";
import { prisma } from "../src/lib/prisma";

async function main() {
  if (!env.ADMIN_PASSWORD) {
    throw new Error(".env ichida ADMIN_PASSWORD yo'q (kamida 8 belgi)");
  }

  // Bosh superadmin
  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 10);
  const admin = await prisma.admin.upsert({
    where: { login: env.ADMIN_LOGIN },
    update: { role: "SUPERADMIN" },
    create: { login: env.ADMIN_LOGIN, passwordHash, role: "SUPERADMIN" },
  });

  // Namunaviy xizmatlar (narxlarni o'zingiznikiga o'zgartiring, so'mda)
  const services: {
    name: string;
    pricingType: "HOURLY" | "FIXED";
    price: number;
  }[] = [
    { name: "Ovoz yozish", pricingType: "HOURLY", price: 100000 },
    { name: "Miksing", pricingType: "FIXED", price: 200000 },
    { name: "Mastering", pricingType: "FIXED", price: 150000 },
    { name: "Dublyaj", pricingType: "HOURLY", price: 120000 },
  ];
  for (const s of services) {
    await prisma.service.upsert({
      where: { adminId_name: { adminId: admin.id, name: s.name } },
      update: {},
      create: { ...s, adminId: admin.id },
    });
  }

  // Hisoblar: to'lov usuli bo'yicha avtomatik shu hisobga kirim tushadi
  const accounts: {
    name: string;
    type: "CASH" | "CARD" | "BANK";
    paymentMethod: "CASH" | "CARD" | "TRANSFER";
  }[] = [
    { name: "Naqd kassa", type: "CASH", paymentMethod: "CASH" },
    { name: "Karta", type: "CARD", paymentMethod: "CARD" },
    { name: "Bank hisobi", type: "BANK", paymentMethod: "TRANSFER" },
  ];
  for (const a of accounts) {
    await prisma.account.upsert({
      where: { adminId_name: { adminId: admin.id, name: a.name } },
      update: {},
      create: { ...a, adminId: admin.id },
    });
  }

  // Kategoriyalar
  const categories: { name: string; kind: "INCOME" | "EXPENSE" }[] = [
    { name: "Xizmat tushumi", kind: "INCOME" },
    { name: "Boshqa kirim", kind: "INCOME" },
    { name: "Kommunal", kind: "EXPENSE" },
    { name: "Internet", kind: "EXPENSE" },
    { name: "Jihoz va ta'mirlash", kind: "EXPENSE" },
    { name: "Reklama", kind: "EXPENSE" },
    { name: "Soliq", kind: "EXPENSE" },
    { name: "Egasi uchun", kind: "EXPENSE" },
    { name: "Boshqa chiqim", kind: "EXPENSE" },
  ];
  for (const c of categories) {
    await prisma.category.upsert({
      where: { adminId_name_kind: { adminId: admin.id, name: c.name, kind: c.kind } },
      update: {},
      create: { ...c, adminId: admin.id },
    });
  }

  // Daftar yuritilishidan oldin kiritilgan to'lovlarni kirim sifatida ko'chirish
  const orphans = await prisma.payment.findMany({
    where: { voidedAt: null, transaction: { is: null } },
    include: { booking: { include: { client: true } } },
  });
  for (const p of orphans) {
    const [account, incomeCategory] = await Promise.all([
      prisma.account.findUnique({
        where: { adminId_paymentMethod: { adminId: p.adminId, paymentMethod: p.method } },
      }),
      prisma.category.findUnique({
        where: { adminId_name_kind: { adminId: p.adminId, name: "Xizmat tushumi", kind: "INCOME" } },
      }),
    ]);
    if (!account) continue;
    await prisma.transaction.create({
      data: {
        adminId: p.adminId,
        type: "INCOME",
        amount: p.amount,
        occurredAt: p.paidAt,
        accountId: account.id,
        categoryId: incomeCategory?.id,
        paymentId: p.id,
        bookingId: p.bookingId,
        counterparty: `${p.booking.client.firstName} ${p.booking.client.lastName}`,
        note: p.isAdvance ? "Bron avansi" : "Bron to'lovi",
      },
    });
  }

  console.log("Seed tayyor: admin, xizmatlar, hisoblar va kategoriyalar");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
