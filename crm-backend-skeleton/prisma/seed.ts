import bcrypt from "bcryptjs";
import { env } from "../src/env";
import { prisma } from "../src/lib/prisma";

async function main() {
  if (!env.ADMIN_PASSWORD) {
    throw new Error(".env ichida ADMIN_PASSWORD yo'q (kamida 8 belgi)");
  }

  // Yagona admin
  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 10);
  await prisma.admin.upsert({
    where: { login: env.ADMIN_LOGIN },
    update: { passwordHash },
    create: { login: env.ADMIN_LOGIN, passwordHash },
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

  console.log("Seed tayyor: admin va namunaviy xizmatlar yaratildi");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
