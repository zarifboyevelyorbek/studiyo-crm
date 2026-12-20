import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import express, { type NextFunction, type Request, type Response } from "express";
import { ZodError } from "zod";
import { HttpError } from "./lib/httpError";
import { requireAuth } from "./middleware/auth";
import { loginLimiter } from "./middleware/rateLimit";
import { authRouter } from "./routes/auth";
import { bookingsRouter } from "./routes/bookings";
import { clientsRouter } from "./routes/clients";
import { financeRouter } from "./routes/finance";
import { servicesRouter } from "./routes/services";
import { smsRouter } from "./routes/sms";
import { telegramRouter, telegramWebhookRouter } from "./routes/telegram";

export const app = express();

app.set("trust proxy", 1);
app.use(cors());
app.use(express.json());

app.get("/api/v1/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/v1/auth/login", loginLimiter);
app.use("/api/v1/auth/register", loginLimiter);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/clients", requireAuth, clientsRouter);
app.use("/api/v1/services", requireAuth, servicesRouter);
app.use("/api/v1/bookings", requireAuth, bookingsRouter);
app.use("/api/v1/finance", requireAuth, financeRouter);
app.use("/api/v1/sms", requireAuth, smsRouter);
app.use("/api/v1/telegram/webhook", telegramWebhookRouter);
app.use("/api/v1/telegram", requireAuth, telegramRouter);

// Tayyor frontend'ni shu serverning o'zi beradi (telefon ham shu manzildan kiradi)
const dist = path.resolve(process.cwd(), "frontend/dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api/")) {
      next();
      return;
    }
    res.sendFile(path.join(dist, "index.html"));
  });
}

function prismaCode(err: unknown): string | undefined {
  if (typeof err === "object" && err !== null && "code" in err) {
    return String((err as { code: unknown }).code);
  }
  return undefined;
}

import { prisma } from "./lib/prisma";

function logServerError(
  req: Request,
  res: Response,
  status: number,
  message: string,
  details?: unknown,
) {
  // O'zining xatolarini saqlashda cheksiz tsikl bo'lmasin
  if (req.originalUrl.startsWith("/api/v1/auth/error-report")) return;
  const adminId = typeof res.locals.adminId === "number" ? res.locals.adminId : null;
  const login = typeof res.locals.adminLogin === "string" ? res.locals.adminLogin : null;
  const detailStr =
    details !== undefined
      ? (typeof details === "string" ? details : JSON.stringify(details)).slice(0, 1000)
      : null;

  void prisma.userErrorLog
    .create({
      data: {
        adminId,
        login,
        path: req.originalUrl.slice(0, 200),
        method: req.method,
        status,
        message: message.slice(0, 500),
        details: detailStr,
      },
    })
    .catch(() => {});
}

app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    if (err.status >= 500 || res.locals.adminId) {
      logServerError(req, res, err.status, err.message, err.details);
    }
    res.status(err.status).json({ error: err.message, details: err.details });
    return;
  }
  if (err instanceof ZodError) {
    if (res.locals.adminId) {
      logServerError(req, res, 400, "Ma'lumotlar noto'g'ri", err.issues);
    }
    res.status(400).json({ error: "Ma'lumotlar noto'g'ri", issues: err.issues });
    return;
  }
  if (err instanceof SyntaxError) {
    res.status(400).json({ error: "So'rovdagi JSON noto'g'ri" });
    return;
  }
  const code = prismaCode(err);
  if (code === "P2002") {
    res.status(409).json({ error: "Bunday yozuv allaqachon mavjud (telefon yoki nom takrorlangan)" });
    return;
  }
  if (code === "P2025") {
    res.status(404).json({ error: "Yozuv topilmadi" });
    return;
  }
  console.error(err);
  logServerError(
    req,
    res,
    500,
    err instanceof Error ? err.message : "Server xatosi",
    err instanceof Error ? err.stack : undefined,
  );
  res.status(500).json({ error: "Server xatosi" });
});
