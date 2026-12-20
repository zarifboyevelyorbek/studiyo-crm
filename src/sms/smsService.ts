import { prisma } from "../lib/prisma";
import { sendTelegramMessage } from "../telegram/telegramService";
import { activeSmsProviderName, getSmsProvider } from "./provider";
import { rescheduledText, templates } from "./templates";

const HOUR = 3_600_000;
const MAX_ATTEMPTS = 3;
let currentRun: Promise<void> | null = null;
let rerunRequested = false;

async function runDueSmsLoop() {
  do {
    rerunRequested = false;
    try {
      const due = await prisma.smsLog.findMany({
        where: { status: "PENDING", scheduledAt: { lte: new Date() } },
        orderBy: { scheduledAt: "asc" },
        take: 20,
        include: {
          booking: { select: { status: true } },
          admin: { select: { telegramBotToken: true, studioName: true } },
          client: { select: { telegramChatId: true } },
        },
      });
      const provider = getSmsProvider();
      const smsProviderName = activeSmsProviderName();

      for (const sms of due) {
        const isReminder = sms.type === "REMINDER_DAY" || sms.type === "REMINDER_HOUR";
        if (
          isReminder &&
          sms.booking &&
          (sms.booking.status === "CANCELLED" || sms.booking.status === "NO_SHOW")
        ) {
          await prisma.smsLog.delete({ where: { id: sms.id } }).catch(() => {});
          continue;
        }

        try {
          if (sms.admin?.telegramBotToken && sms.client?.telegramChatId) {
            const studioHeader = sms.admin.studioName?.trim()
              ? `🎙 <b>${sms.admin.studioName.trim()}</b>\n\n`
              : "";
            await sendTelegramMessage(
              sms.admin.telegramBotToken,
              sms.client.telegramChatId,
              `${studioHeader}${sms.text}`,
            );
            await prisma.smsLog.update({
              where: { id: sms.id },
              data: { status: "SENT", channel: "telegram", sentAt: new Date(), error: null },
            });
          } else if (sms.admin?.telegramBotToken && smsProviderName === "console") {
            await prisma.smsLog.update({
              where: { id: sms.id },
              data: {
                status: "FAILED",
                channel: "telegram",
                attempts: MAX_ATTEMPTS,
                error: "Mijoz Telegram botga ulanmagan (taklif havolasini yuboring)",
              },
            });
          } else {
            await provider.send(sms.phone, sms.text);
            await prisma.smsLog.update({
              where: { id: sms.id },
              data: { status: "SENT", channel: "sms", sentAt: new Date(), error: null },
            });
          }
        } catch (err) {
          const attempts = sms.attempts + 1;
          const message = err instanceof Error ? err.message : String(err);
          await prisma.smsLog.update({
            where: { id: sms.id },
            data:
              attempts >= MAX_ATTEMPTS
                ? { status: "FAILED", attempts, error: message }
                : {
                    attempts,
                    error: message,
                    scheduledAt: new Date(Date.now() + attempts * 2 * 60_000),
                  },
          });
        }
      }
    } catch (err) {
      console.error("SMS yuborishda xato:", err);
    }
  } while (rerunRequested);
}

// Vaqti kelgan (PENDING) xabarlarni yuboradi
export async function processDueSms() {
  if (currentRun) {
    rerunRequested = true;
    await currentRun;
    return;
  }
  currentRun = runDueSmsLoop().finally(() => {
    currentRun = null;
  });
  await currentRun;
}

// Yangi bron uchun tasdiq va eslatmalarni rejalashtiradi.
// Xato chiqsa ham bron yaratilishiga xalaqit bermaydi.
export async function scheduleBookingSms(bookingId: number) {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { client: true },
    });
    if (!booking) return;

    const now = new Date();
    const start = booking.startAt;

    const rows: {
      type: "CONFIRMATION" | "REMINDER_DAY" | "REMINDER_HOUR";
      text: string;
      scheduledAt: Date;
    }[] = [
      { type: "CONFIRMATION", text: templates.confirmation(start), scheduledAt: now },
    ];

    const dayBefore = new Date(start.getTime() - 24 * HOUR);
    if (dayBefore > now) {
      rows.push({
        type: "REMINDER_DAY",
        text: templates.reminderDay(start),
        scheduledAt: dayBefore,
      });
    }

    const hoursBefore = new Date(start.getTime() - 2 * HOUR);
    if (hoursBefore > now) {
      rows.push({
        type: "REMINDER_HOUR",
        text: templates.reminderHour(start),
        scheduledAt: hoursBefore,
      });
    }

    await prisma.smsLog.createMany({
      data: rows.map((r) => ({
        ...r,
        adminId: booking.adminId,
        clientId: booking.clientId,
        bookingId: booking.id,
        phone: booking.client.phone,
      })),
    });

    void processDueSms(); // tasdiq SMS darhol ketsin
  } catch (err) {
    console.error("SMS rejalashtirishda xato:", err);
  }
}

// Bron bekor qilinganda: kutilayotgan eslatmalar o'chadi, bekor qilish SMS ketadi
export async function onBookingCancelled(bookingId: number) {
  try {
    await prisma.smsLog.deleteMany({ where: { bookingId, status: "PENDING" } });

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { client: true },
    });
    if (!booking) return;

    await prisma.smsLog.create({
      data: {
        adminId: booking.adminId,
        clientId: booking.clientId,
        bookingId: booking.id,
        type: "CANCELLATION",
        phone: booking.client.phone,
        text: templates.cancellation(booking.startAt),
        scheduledAt: new Date(),
      },
    });

    void processDueSms();
  } catch (err) {
    console.error("Bekor qilish SMS'ida xato:", err);
  }
}

// Har 30 soniyada vaqti kelgan xabarlarni tekshiradi
export function startSmsWorker() {
  void processDueSms();
  setInterval(() => void processDueSms(), 30_000);
}

// Bron ko'chirilganda: eski eslatmalar o'chadi, ko'chirish xabari va yangi eslatmalar rejalashtiriladi
export async function onBookingRescheduled(bookingId: number) {
  try {
    await prisma.smsLog.deleteMany({ where: { bookingId, status: "PENDING" } });

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { client: true },
    });
    if (!booking) return;

    const now = new Date();
    const start = booking.startAt;
    const rows: {
      type: "RESCHEDULED" | "REMINDER_DAY" | "REMINDER_HOUR";
      text: string;
      scheduledAt: Date;
    }[] = [{ type: "RESCHEDULED", text: rescheduledText(start), scheduledAt: now }];

    const dayBefore = new Date(start.getTime() - 24 * HOUR);
    if (dayBefore > now) {
      rows.push({ type: "REMINDER_DAY", text: templates.reminderDay(start), scheduledAt: dayBefore });
    }
    const hoursBefore = new Date(start.getTime() - 2 * HOUR);
    if (hoursBefore > now) {
      rows.push({ type: "REMINDER_HOUR", text: templates.reminderHour(start), scheduledAt: hoursBefore });
    }

    await prisma.smsLog.createMany({
      data: rows.map((r) => ({
        ...r,
        adminId: booking.adminId,
        clientId: booking.clientId,
        bookingId: booking.id,
        phone: booking.client.phone,
      })),
    });

    void processDueSms();
  } catch (err) {
    console.error("Ko'chirish SMS'ida xato:", err);
  }
}
