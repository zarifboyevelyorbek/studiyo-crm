import crypto from "node:crypto";
import { normalizePhone } from "../lib/phone";
import { prisma } from "../lib/prisma";

const TELEGRAM_API = "https://api.telegram.org";

export interface TelegramBotInfo {
  id: number;
  is_bot: boolean;
  first_name: string;
  username?: string;
}

interface TelegramUpdate {
  update_id?: number;
  message?: {
    message_id: number;
    text?: string;
    from?: {
      id: number;
      username?: string;
      first_name?: string;
      last_name?: string;
    };
    chat: {
      id: number;
      type: string;
    };
    contact?: {
      phone_number: string;
      first_name?: string;
      user_id?: number;
    };
  };
}

const MAIN_MENU_KEYBOARD = {
  keyboard: [
    [{ text: "📅 Mening bronlarim" }, { text: "🎙 Xizmatlar va narxlar" }],
    [{ text: "📍 Studiya lokatsiyasi" }, { text: "📞 Aloqa va ish vaqti" }],
  ],
  resize_keyboard: true,
};

const CONTACT_REQUEST_KEYBOARD = {
  keyboard: [
    [{ text: "📱 Telefon raqamni yuborish", request_contact: true }],
    [{ text: "🎙 Xizmatlar va narxlar" }, { text: "📍 Studiya lokatsiyasi" }],
  ],
  resize_keyboard: true,
};

export function generateWebhookSecret(): string {
  return crypto.randomBytes(24).toString("hex");
}

async function callTelegramApi<T = unknown>(
  token: string,
  method: string,
  payload?: Record<string, unknown>,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(`${TELEGRAM_API}/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload ? JSON.stringify(payload) : undefined,
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      description?: string;
      result?: T;
    };
    if (!res.ok || !data.ok) {
      throw new Error(data.description || `Telegram API xatosi (${res.status})`);
    }
    return data.result as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function getBotMe(token: string): Promise<TelegramBotInfo> {
  return callTelegramApi<TelegramBotInfo>(token.trim(), "getMe");
}

export async function setBotWebhook(
  token: string,
  webhookUrl: string,
  secretToken: string,
): Promise<void> {
  await callTelegramApi(token.trim(), "setWebhook", {
    url: webhookUrl,
    secret_token: secretToken,
    allowed_updates: ["message"],
    drop_pending_updates: false,
  });

  // Bot menyusidagi tezkor buyruqlarni sozlash
  await callTelegramApi(token.trim(), "setMyCommands", {
    commands: [
      { command: "start", description: "Botni ishga tushirish / ulanish" },
      { command: "bookings", description: "Mening bronlarim" },
      { command: "services", description: "Xizmatlar va narxlar" },
      { command: "location", description: "Studiya lokatsiyasi" },
      { command: "contact", description: "Aloqa va ish vaqti" },
    ],
  }).catch(() => {});
}

export async function deleteBotWebhook(token: string): Promise<void> {
  await callTelegramApi(token.trim(), "deleteWebhook", {
    drop_pending_updates: false,
  }).catch(() => {});
}

export async function sendTelegramMessage(
  token: string,
  chatId: string | number,
  text: string,
  extra?: Record<string, unknown>,
): Promise<void> {
  await callTelegramApi(token.trim(), "sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    ...extra,
  });
}

export async function sendTelegramLocation(
  token: string,
  chatId: string | number,
  latitude: number,
  longitude: number,
): Promise<void> {
  await callTelegramApi(token.trim(), "sendLocation", {
    chat_id: chatId,
    latitude,
    longitude,
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function formatMoney(amount: number): string {
  return `${Math.round(amount).toLocaleString("ru-RU").replace(/,/g, " ")} so'm`;
}

function formatDateTime(d: Date): string {
  return d.toLocaleString("ru-RU", {
    timeZone: "Asia/Tashkent",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString("ru-RU", {
    timeZone: "Asia/Tashkent",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const BOOKING_STATUS_UZ: Record<string, string> = {
  PENDING: "⏳ Kutilmoqda",
  CONFIRMED: "✅ Tasdiqlangan",
  COMPLETED: "🎵 Yakunlangan",
  NO_SHOW: "❌ Kelmadi",
  CANCELLED: "🚫 Bekor qilingan",
};

async function findClientByPhoneFlexible(adminId: number, rawPhone: string) {
  const normalized = normalizePhone(rawPhone);
  if (normalized) {
    const exact = await prisma.client.findFirst({
      where: { adminId, phone: normalized },
    });
    if (exact) return exact;
  }
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.length >= 9) {
    const tail = digits.slice(-9);
    const byTail = await prisma.client.findFirst({
      where: { adminId, phone: { endsWith: tail } },
    });
    if (byTail) return byTail;
  }
  return null;
}

export async function handleTelegramUpdate(
  adminId: number,
  secretHeader: string | undefined,
  update: TelegramUpdate,
): Promise<void> {
  const admin = await prisma.admin.findUnique({
    where: { id: adminId },
    select: {
      id: true,
      login: true,
      isActive: true,
      studioName: true,
      studioPhone: true,
      studioAddress: true,
      studioHours: true,
      studioLat: true,
      studioLng: true,
      studioAbout: true,
      telegramBotToken: true,
      telegramWebhookSecret: true,
    },
  });

  if (!admin || !admin.isActive || !admin.telegramBotToken) return;
  if (admin.telegramWebhookSecret && secretHeader !== admin.telegramWebhookSecret) {
    throw new Error("Webhook secret noto'g'ri");
  }

  const msg = update.message;
  if (!msg || !msg.chat) return;

  const token = admin.telegramBotToken;
  const chatId = String(msg.chat.id);
  const username = msg.from?.username ? `@${msg.from.username}` : null;
  const studioTitle = escapeHtml(admin.studioName?.trim() || "Ovoz yozish studiyasi");
  const text = (msg.text || "").trim();

  // 1. Mijoz telefon raqamini ulashganda
  if (msg.contact?.phone_number) {
    const client = await findClientByPhoneFlexible(admin.id, msg.contact.phone_number);
    if (!client) {
      await sendTelegramMessage(
        token,
        chatId,
        `Assalomu alaykum!\n\nRaqamingiz hozircha <b>${studioTitle}</b> bazasidan topilmadi. Studiya administratori sizni ro'yxatga qo'shgach, qaytadan /start bosing.\n\nHozircha quyidagi menyudan xizmatlar va lokatsiyani ko'rishingiz mumkin:`,
        { reply_markup: CONTACT_REQUEST_KEYBOARD },
      );
      return;
    }

    await prisma.client.update({
      where: { id: client.id },
      data: { telegramChatId: chatId, telegramUsername: username },
    });

    await sendTelegramMessage(
      token,
      chatId,
      `✅ <b>Muvaffaqiyatli ulandi!</b>\n\nAssalomu alaykum, <b>${escapeHtml(client.firstName)}</b>! Endi <b>${studioTitle}</b> bronlaringiz va eslatmalari shu bot orqali avtomatik kelib turadi.`,
      { reply_markup: MAIN_MENU_KEYBOARD },
    );
    return;
  }

  // 2. /start (yoki deep-link /start client_123)
  if (text.startsWith("/start")) {
    const payload = text.split(/\s+/)[1] || "";
    if (payload.startsWith("client_")) {
      const clientId = Number(payload.replace("client_", ""));
      if (Number.isInteger(clientId) && clientId > 0) {
        const client = await prisma.client.findFirst({
          where: { id: clientId, adminId: admin.id },
        });
        if (client) {
          await prisma.client.update({
            where: { id: client.id },
            data: { telegramChatId: chatId, telegramUsername: username },
          });
          await sendTelegramMessage(
            token,
            chatId,
            `🎙 <b>${studioTitle}</b> botiga xush kelibsiz, <b>${escapeHtml(client.firstName)}</b>!\n\nSizning profilingiz avtomatik ulandi. Bron tasdiqlari va eslatmalar endi shu yerda keladi.`,
            { reply_markup: MAIN_MENU_KEYBOARD },
          );
          return;
        }
      }
    }

    const linked = await prisma.client.findFirst({
      where: { adminId: admin.id, telegramChatId: chatId },
    });

    if (linked) {
      await sendTelegramMessage(
        token,
        chatId,
        `🎙 <b>${studioTitle}</b>\n\nXush kelibsiz, <b>${escapeHtml(linked.firstName)}</b>! Kerakli bo'limni tanlang:`,
        { reply_markup: MAIN_MENU_KEYBOARD },
      );
      return;
    }

    await sendTelegramMessage(
      token,
      chatId,
      `🎙 <b>${studioTitle}</b> rasmiy botiga xush kelibsiz!\n\nBronlaringizni ko'rish va eslatmalarni avtomatik olish uchun quyidagi <b>"📱 Telefon raqamni yuborish"</b> tugmasini bosing:`,
      { reply_markup: CONTACT_REQUEST_KEYBOARD },
    );
    return;
  }

  // 3. Mening bronlarim
  if (text === "📅 Mening bronlarim" || text === "/bookings") {
    const client = await prisma.client.findFirst({
      where: { adminId: admin.id, telegramChatId: chatId },
    });
    if (!client) {
      await sendTelegramMessage(
        token,
        chatId,
        `Bronlaringizni ko'rish uchun avval <b>"📱 Telefon raqamni yuborish"</b> tugmasini bosing.`,
        { reply_markup: CONTACT_REQUEST_KEYBOARD },
      );
      return;
    }

    const bookings = await prisma.booking.findMany({
      where: { adminId: admin.id, clientId: client.id },
      orderBy: { startAt: "desc" },
      take: 6,
      include: {
        items: { include: { service: { select: { name: true } } } },
      },
    });

    if (bookings.length === 0) {
      await sendTelegramMessage(
        token,
        chatId,
        `Sizda hozircha bronlar yo'q.`,
        { reply_markup: MAIN_MENU_KEYBOARD },
      );
      return;
    }

    const lines = bookings.map((b, i) => {
      const services = b.items.map((it) => it.service.name).join(", ") || "Xizmat";
      const status = BOOKING_STATUS_UZ[b.status] || b.status;
      return `${i + 1}. <b>${formatDateTime(b.startAt)} - ${formatTime(b.endAt)}</b>\n   🎙 ${escapeHtml(services)}\n   💰 ${formatMoney(b.total)} | ${status}`;
    });

    await sendTelegramMessage(
      token,
      chatId,
      `📅 <b>${escapeHtml(client.firstName)} — oxirgi bronlaringiz:</b>\n\n${lines.join("\n\n")}`,
      { reply_markup: MAIN_MENU_KEYBOARD },
    );
    return;
  }

  // 4. Xizmatlar va narxlar
  if (text === "🎙 Xizmatlar va narxlar" || text === "/services") {
    const services = await prisma.service.findMany({
      where: { adminId: admin.id, isActive: true },
      orderBy: { id: "asc" },
    });

    if (services.length === 0) {
      await sendTelegramMessage(
        token,
        chatId,
        `Hozircha faol xizmatlar ro'yxati kiritilmagan.`,
        { reply_markup: MAIN_MENU_KEYBOARD },
      );
      return;
    }

    const list = services
      .map((s) => {
        const unit = s.pricingType === "HOURLY" ? "soatiga" : "dona / xizmat";
        return `• <b>${escapeHtml(s.name)}</b> — ${formatMoney(s.price)} (${unit})`;
      })
      .join("\n");

    await sendTelegramMessage(
      token,
      chatId,
      `🎙 <b>${studioTitle} — Xizmatlar va narxlar:</b>\n\n${list}`,
      { reply_markup: MAIN_MENU_KEYBOARD },
    );
    return;
  }

  // 5. Studiya lokatsiyasi
  if (text === "📍 Studiya lokatsiyasi" || text === "/location") {
    const hasCoords =
      typeof admin.studioLat === "number" &&
      typeof admin.studioLng === "number" &&
      Number.isFinite(admin.studioLat) &&
      Number.isFinite(admin.studioLng);

    if (hasCoords) {
      await sendTelegramLocation(token, chatId, admin.studioLat!, admin.studioLng!);
      const gMaps = `https://maps.google.com/?q=${admin.studioLat},${admin.studioLng}`;
      const yMaps = `https://yandex.uz/maps/?pt=${admin.studioLng},${admin.studioLat}&z=16&l=map`;
      const addr = admin.studioAddress?.trim()
        ? `\n🏠 Manzil: <b>${escapeHtml(admin.studioAddress.trim())}</b>`
        : "";
      await sendTelegramMessage(
        token,
        chatId,
        `📍 <b>${studioTitle} lokatsiyasi</b>${addr}\n\n🗺 <a href="${gMaps}">Google Maps</a> | <a href="${yMaps}">Yandex Maps</a>`,
        { reply_markup: MAIN_MENU_KEYBOARD, disable_web_page_preview: true },
      );
      return;
    }

    if (admin.studioAddress?.trim()) {
      await sendTelegramMessage(
        token,
        chatId,
        `📍 <b>${studioTitle} manzili:</b>\n${escapeHtml(admin.studioAddress.trim())}`,
        { reply_markup: MAIN_MENU_KEYBOARD },
      );
      return;
    }

    await sendTelegramMessage(
      token,
      chatId,
      `Studiya lokatsiyasi hali sozlanmagan. Administrator bilan bog'laning.`,
      { reply_markup: MAIN_MENU_KEYBOARD },
    );
    return;
  }

  // 6. Aloqa va ish vaqti
  if (text === "📞 Aloqa va ish vaqti" || text === "/contact") {
    const parts = [`🏢 <b>${studioTitle}</b>`];
    if (admin.studioAbout?.trim()) parts.push(escapeHtml(admin.studioAbout.trim()));
    if (admin.studioPhone?.trim()) parts.push(`📞 Telefon: <b>${escapeHtml(admin.studioPhone.trim())}</b>`);
    if (admin.studioHours?.trim()) parts.push(`🕒 Ish vaqti: <b>${escapeHtml(admin.studioHours.trim())}</b>`);
    if (admin.studioAddress?.trim()) parts.push(`📍 Manzil: ${escapeHtml(admin.studioAddress.trim())}`);

    if (parts.length === 1) {
      parts.push("Aloqa ma'lumotlari hali kiritilmagan.");
    }

    await sendTelegramMessage(token, chatId, parts.join("\n\n"), {
      reply_markup: MAIN_MENU_KEYBOARD,
    });
    return;
  }

  // Noma'lum xabar bo'lsa menyuni ko'rsatamiz
  await sendTelegramMessage(
    token,
    chatId,
    `Quyidagi tugmalardan birini tanlang:`,
    { reply_markup: MAIN_MENU_KEYBOARD },
  );
}
