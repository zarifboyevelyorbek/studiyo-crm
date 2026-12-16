import bcrypt from "bcryptjs";
import { env } from "../src/env";
import { prisma } from "../src/lib/prisma";

async function main() {
  if (!env.ADMIN_PASSWORD) {
    throw new Error(".env ichida ADMIN_PASSWORD yo'q (kamida 8 belgi)");
  }

  // Bosh superadmin
  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 10);
  await prisma.admin.upsert({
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
      where: { name: s.name },
      update: {},
      create: s,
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
      where: { name: a.name },
      update: {},
      create: a,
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
      where: { name_kind: { name: c.name, kind: c.kind } },
      update: {},
      create: c,
    });
  }

  // Daftar yuritilishidan oldin kiritilgan to'lovlarni kirim sifatida ko'chirish
  const incomeCategory = await prisma.category.findUniqueOrThrow({
    where: { name_kind: { name: "Xizmat tushumi", kind: "INCOME" } },
  });
  const orphans = await prisma.payment.findMany({
    where: { voidedAt: null, transaction: { is: null } },
    include: { booking: { include: { client: true } } },
  });
  for (const p of orphans) {
    const account = await prisma.account.findUnique({
      where: { paymentMethod: p.method },
    });
    if (!account) continue;
    await prisma.transaction.create({
      data: {
        type: "INCOME",
        amount: p.amount,
        occurredAt: p.paidAt,
        accountId: account.id,
        categoryId: incomeCategory.id,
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
