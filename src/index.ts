import { app } from "./app";
import { env } from "./env";
import { ensureBootstrap } from "./lib/bootstrap";
import { prisma } from "./lib/prisma";
import { startSmsWorker } from "./sms/smsService";

async function main() {
  await ensureBootstrap();

  const server = app.listen(env.PORT, "0.0.0.0", () => {
    console.log(`Server ishga tushdi: http://localhost:${env.PORT}/api/v1/health`);
    startSmsWorker();
  });

  const shutdown = (signal: string) => {
    console.log(`${signal} qabul qilindi, server yopilmoqda...`);
    server.close(() => {
      void prisma.$disconnect().finally(() => process.exit(0));
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((err) => {
  console.error("Serverni ishga tushirishda xato:", err);
  process.exit(1);
});
