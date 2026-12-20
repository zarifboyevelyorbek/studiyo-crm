import { Router, type Request } from "express";
import { z } from "zod";
import { HttpError } from "../lib/httpError";
import { prisma } from "../lib/prisma";
import { requireSuperAdmin } from "../middleware/auth";
import {
  deleteBotWebhook,
  generateWebhookSecret,
  getBotMe,
  handleTelegramUpdate,
  sendTelegramMessage,
  setBotWebhook,
} from "../telegram/telegramService";

// Ochiq webhook endpoint: /api/v1/telegram/webhook/:adminId
export const telegramWebhookRouter = Router();

telegramWebhookRouter.post("/:adminId", async (req, res) => {
  const adminId = Number(req.params.adminId);
  if (!Number.isInteger(adminId) || adminId <= 0) {
    res.status(400).json({ ok: false });
    return;
  }

  const secretHeader = req.header("x-telegram-bot-api-secret-token");
  try {
    await handleTelegramUpdate(adminId, secretHeader, req.body);
    res.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("secret")) {
      res.status(403).json({ ok: false });
      return;
    }
    console.error("Telegram webhook xatosi:", msg);
    res.json({ ok: true });
  }
});

// Himoyalangan endpointlar: /api/v1/telegram/*
export const telegramRouter = Router();

const idSchema = z.coerce.number().int().positive();

function resolvePublicBaseUrl(req: Request): string {
  const configured = process.env.PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  const proto = (req.header("x-forwarded-proto") || req.protocol || "https")
    .split(",")[0]
    .trim();
  const host = (req.header("x-forwarded-host") || req.get("host") || "").split(",")[0].trim();
  return `${proto}://${host}`;
}

function maskToken(token: string | null): string | null {
  if (!token) return null;
  if (token.length <= 12) return "••••••••";
  return `${token.slice(0, 6)}••••••${token.slice(-4)}`;
}

async function getAdminTelegramSettings(req: Request, targetAdminId: number) {
  const [admin, totalClients, linkedClients] = await Promise.all([
    prisma.admin.findUnique({
      where: { id: targetAdminId },
      select: {
        id: true,
        login: true,
        studioName: true,
        studioPhone: true,
        studioAddress: true,
        studioHours: true,
        studioLat: true,
        studioLng: true,
        studioAbout: true,
        telegramBotToken: true,
        telegramBotUsername: true,
      },
    }),
    prisma.client.count({ where: { adminId: targetAdminId } }),
    prisma.client.count({ where: { adminId: targetAdminId, telegramChatId: { not: null } } }),
  ]);

  if (!admin) throw new HttpError(404, "Foydalanuvchi topilmadi");

  const baseUrl = resolvePublicBaseUrl(req);
  return {
    adminId: admin.id,
    login: admin.login,
    studioName: admin.studioName ?? "",
    studioPhone: admin.studioPhone ?? "",
    studioAddress: admin.studioAddress ?? "",
    studioHours: admin.studioHours ?? "",
    studioLat: admin.studioLat,
    studioLng: admin.studioLng,
    studioAbout: admin.studioAbout ?? "",
    hasBot: Boolean(admin.telegramBotToken),
    botUsername: admin.telegramBotUsername,
    maskedToken: maskToken(admin.telegramBotToken),
    webhookUrl: `${baseUrl}/api/v1/telegram/webhook/${admin.id}`,
    stats: { totalClients, linkedClients },
  };
}

const settingsSchema = z.object({
  studioName: z.string().max(120).optional().nullable(),
  studioPhone: z.string().max(40).optional().nullable(),
  studioAddress: z.string().max(250).optional().nullable(),
  studioHours: z.string().max(100).optional().nullable(),
  studioLat: z.number().min(-90).max(90).optional().nullable(),
  studioLng: z.number().min(-180).max(180).optional().nullable(),
  studioAbout: z.string().max(500).optional().nullable(),
  telegramBotToken: z.string().max(200).optional(),
});

async function updateAdminTelegramSettings(req: Request, targetAdminId: number) {
  const body = settingsSchema.parse(req.body);
  const existing = await prisma.admin.findUnique({
    where: { id: targetAdminId },
    select: {
      id: true,
      telegramBotToken: true,
      telegramBotUsername: true,
      telegramWebhookSecret: true,
    },
  });
  if (!existing) throw new HttpError(404, "Foydalanuvchi topilmadi");

  let nextToken = existing.telegramBotToken;
  let nextUsername = existing.telegramBotUsername;
  let nextSecret = existing.telegramWebhookSecret;

  const incomingToken = body.telegramBotToken?.trim();
  if (incomingToken) {
    let botInfo;
    try {
      botInfo = await getBotMe(incomingToken);
    } catch (err) {
      throw new HttpError(
        400,
        err instanceof Error ? `Bot token yaroqsiz: ${err.message}` : "Bot token yaroqsiz",
      );
    }

    const secret = existing.telegramWebhookSecret || generateWebhookSecret();
    const webhookUrl = `${resolvePublicBaseUrl(req)}/api/v1/telegram/webhook/${targetAdminId}`;
    try {
      await setBotWebhook(incomingToken, webhookUrl, secret);
    } catch (err) {
      throw new HttpError(
        502,
        err instanceof Error ? `Webhook ulanmadi: ${err.message}` : "Telegram webhook ulanmadi",
      );
    }

    nextToken = incomingToken;
    nextUsername = botInfo.username || botInfo.first_name;
    nextSecret = secret;
  }

  const updated = await prisma.admin.update({
    where: { id: targetAdminId },
    data: {
      studioName: body.studioName?.trim() || null,
      studioPhone: body.studioPhone?.trim() || null,
      studioAddress: body.studioAddress?.trim() || null,
      studioHours: body.studioHours?.trim() || null,
      studioLat: body.studioLat ?? null,
      studioLng: body.studioLng ?? null,
      studioAbout: body.studioAbout?.trim() || null,
      telegramBotToken: nextToken,
      telegramBotUsername: nextUsername,
      telegramWebhookSecret: nextSecret,
    },
    select: {
      telegramBotToken: true,
      telegramBotUsername: true,
    },
  });

  return {
    ok: true,
    hasBot: Boolean(updated.telegramBotToken),
    botUsername: updated.telegramBotUsername,
    maskedToken: maskToken(updated.telegramBotToken),
  };
}

async function disconnectAdminBot(targetAdminId: number) {
  const admin = await prisma.admin.findUnique({
    where: { id: targetAdminId },
    select: { telegramBotToken: true },
  });
  if (!admin) throw new HttpError(404, "Foydalanuvchi topilmadi");
  if (admin.telegramBotToken) {
    await deleteBotWebhook(admin.telegramBotToken);
  }
  await prisma.admin.update({
    where: { id: targetAdminId },
    data: {
      telegramBotToken: null,
      telegramBotUsername: null,
      telegramWebhookSecret: null,
    },
  });
}

// Oddiy admin uchun faqat o'qish (mijoz taklif havolasi uchun)
telegramRouter.get("/settings", async (req, res) => {
  const adminId = res.locals.adminId as number;
  res.json(await getAdminTelegramSettings(req, adminId));
});

// Faqat SUPERADMIN: istalgan studiya/admin botini boshqarish
telegramRouter.get("/admin/:adminId", requireSuperAdmin, async (req, res) => {
  const targetAdminId = idSchema.parse(req.params.adminId);
  res.json(await getAdminTelegramSettings(req, targetAdminId));
});

telegramRouter.put("/admin/:adminId", requireSuperAdmin, async (req, res) => {
  const targetAdminId = idSchema.parse(req.params.adminId);
  res.json(await updateAdminTelegramSettings(req, targetAdminId));
});

telegramRouter.delete("/admin/:adminId/bot", requireSuperAdmin, async (req, res) => {
  const targetAdminId = idSchema.parse(req.params.adminId);
  await disconnectAdminBot(targetAdminId);
  res.json({ ok: true });
});

// POST /api/v1/telegram/test
telegramRouter.post("/test", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const { clientId, text } = z
    .object({
      clientId: z.coerce.number().int().positive(),
      text: z.string().max(500).optional(),
    })
    .parse(req.body);

  const [admin, client] = await Promise.all([
    prisma.admin.findUnique({
      where: { id: adminId },
      select: { telegramBotToken: true, studioName: true },
    }),
    prisma.client.findFirst({
      where: { id: clientId, adminId },
    }),
  ]);

  if (!admin?.telegramBotToken) {
    throw new HttpError(400, "Telegram bot ulanmagan (superadminga murojaat qiling)");
  }
  if (!client) {
    throw new HttpError(404, "Mijoz topilmadi");
  }
  if (!client.telegramChatId) {
    throw new HttpError(
      400,
      "Bu mijoz hali Telegram botga ulanmagan. Mijozga taklif havolasini yuboring.",
    );
  }

  const studio = admin.studioName?.trim() || "Studiya CRM";
  const msg =
    text?.trim() ||
    `🎙 <b>${studio}</b>\n\nSalom, ${client.firstName}! Bu test xabarnoma — Telegram bot muvaffaqiyatli ishlayapti.`;

  try {
    await sendTelegramMessage(admin.telegramBotToken, client.telegramChatId, msg);
  } catch (err) {
    throw new HttpError(
      502,
      err instanceof Error ? err.message : "Telegram xabar yuborilmadi",
    );
  }

  res.json({ ok: true });
});
