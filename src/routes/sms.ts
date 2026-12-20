import { Router } from "express";
import { z } from "zod";
import { env } from "../env";
import { HttpError } from "../lib/httpError";
import { normalizePhone } from "../lib/phone";
import { prisma } from "../lib/prisma";
import { activeSmsProviderName, getSmsProvider } from "../sms/provider";
import { processDueSms } from "../sms/smsService";

export const smsRouter = Router();

const idSchema = z.coerce.number().int().positive();

// GET /api/v1/sms/status
smsRouter.get("/status", async (_req, res) => {
  const adminId = res.locals.adminId as number;
  const provider = activeSmsProviderName();
  const configured =
    provider === "gateway"
      ? Boolean(env.SMS_GATEWAY_URL?.trim())
      : provider === "eskiz"
        ? Boolean(env.ESKIZ_EMAIL?.trim() && env.ESKIZ_PASSWORD?.trim())
        : true;
  const [pending, sent, failed] = await Promise.all([
    prisma.smsLog.count({ where: { adminId, status: "PENDING" } }),
    prisma.smsLog.count({ where: { adminId, status: "SENT" } }),
    prisma.smsLog.count({ where: { adminId, status: "FAILED" } }),
  ]);
  res.json({
    provider,
    configured,
    from: provider === "gateway" ? "SIM-karta" : env.ESKIZ_FROM?.trim() || "4546",
    counts: { pending, sent, failed },
  });
});

// GET /api/v1/sms  (oxirgi 50 ta xabar)
smsRouter.get("/", async (_req, res) => {
  const adminId = res.locals.adminId as number;
  const logs = await prisma.smsLog.findMany({
    where: { adminId },
    orderBy: { id: "desc" },
    take: 50,
    include: { client: { select: { firstName: true, lastName: true } } },
  });
  res.json(
    logs.map((l) => ({
      id: l.id,
      type: l.type,
      channel: l.channel,
      phone: l.phone,
      text: l.text,
      status: l.status,
      error: l.error,
      attempts: l.attempts,
      scheduledAt: l.scheduledAt,
      sentAt: l.sentAt,
      bookingId: l.bookingId,
      clientName: `${l.client.firstName} ${l.client.lastName}`,
    })),
  );
});

// POST /api/v1/sms/:id/retry
smsRouter.post("/:id/retry", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const id = idSchema.parse(req.params.id);
  const sms = await prisma.smsLog.findFirst({ where: { id, adminId } });
  if (!sms) throw new HttpError(404, "SMS topilmadi");
  if (sms.status === "SENT") throw new HttpError(400, "Bu SMS allaqachon yuborilgan");

  await prisma.smsLog.update({
    where: { id },
    data: { status: "PENDING", attempts: 0, error: null, scheduledAt: new Date() },
  });
  await processDueSms();
  res.json(await prisma.smsLog.findUnique({ where: { id } }));
});

// POST /api/v1/sms/test  (provayder ishlayotganini tekshirish)
smsRouter.post("/test", async (req, res) => {
  const { phone, text } = z
    .object({ phone: z.string(), text: z.string().max(300).optional() })
    .parse(req.body);

  const normalized = normalizePhone(phone);
  if (!normalized) throw new HttpError(400, "Telefon raqami noto'g'ri");

  try {
    await getSmsProvider().send(normalized, text?.trim() || "Bu Eskiz dan test");
  } catch (err) {
    throw new HttpError(502, err instanceof Error ? err.message : "SMS yuborilmadi");
  }
  res.json({ ok: true, provider: activeSmsProviderName() });
});
