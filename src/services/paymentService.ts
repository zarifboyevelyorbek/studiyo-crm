import { HttpError } from "../lib/httpError";
import { prisma } from "../lib/prisma";

const INCOME_CATEGORY = "Xizmat tushumi";

export interface PaymentInput {
  amount: number;
  method: "CASH" | "CARD" | "TRANSFER";
  isAdvance: boolean;
  note?: string;
}

export function formatReceiptNo(paymentId: number) {
  return String(paymentId).padStart(6, "0");
}

// Mijoz to'lovini qabul qiladi: to'lov + hisobga kirim yozuvi + bron holati, bitta tranzaksiyada
export async function addPayment(bookingId: number, data: PaymentInput) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(4243)`;

    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { client: true },
    });
    if (!booking) throw new HttpError(404, "Bron topilmadi");
    if (booking.status === "CANCELLED") {
      throw new HttpError(400, "Bekor qilingan bronga to'lov qo'shib bo'lmaydi");
    }

    const remaining = booking.total - booking.paidAmount;
    if (data.amount > remaining) {
      throw new HttpError(400, "To'lov qolgan qarzdan oshib ketdi", {
        qolganQarz: remaining,
      });
    }

    const account = await tx.account.findUnique({
      where: { paymentMethod: data.method },
    });
    if (!account || !account.isActive) {
      throw new HttpError(400, "Bu to'lov usuli uchun faol hisob topilmadi");
    }

    const category = await tx.category.findUnique({
      where: { name_kind: { name: INCOME_CATEGORY, kind: "INCOME" } },
    });

    const payment = await tx.payment.create({
      data: {
        bookingId,
        amount: data.amount,
        method: data.method,
        isAdvance: data.isAdvance,
        note: data.note,
      },
    });

    await tx.transaction.create({
      data: {
        type: "INCOME",
        amount: data.amount,
        occurredAt: payment.paidAt,
        accountId: account.id,
        categoryId: category?.id,
        paymentId: payment.id,
        bookingId,
        counterparty: `${booking.client.firstName} ${booking.client.lastName}`,
        note: data.isAdvance ? "Bron avansi" : "Bron to'lovi",
      },
    });

    const paidAmount = booking.paidAmount + data.amount;
    const paymentStatus = paidAmount >= booking.total ? "PAID" : "PARTIAL";
    const updated = await tx.booking.update({
      where: { id: bookingId },
      data: { paidAmount, paymentStatus },
    });

    return {
      receiptNo: formatReceiptNo(payment.id),
      payment,
      booking: updated,
    };
  });
}

// Xato kiritilgan to'lovni sababi bilan bekor qiladi (o'chirmaydi)
export async function voidPayment(paymentId: number, reason: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(4243)`;

    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: { booking: true },
    });
    if (!payment) throw new HttpError(404, "To'lov topilmadi");
    if (payment.voidedAt) {
      throw new HttpError(400, "To'lov allaqachon bekor qilingan");
    }

    const now = new Date();
    await tx.payment.update({
      where: { id: paymentId },
      data: { voidedAt: now, voidReason: reason },
    });
    await tx.transaction.updateMany({
      where: { paymentId, voidedAt: null },
      data: { voidedAt: now, voidReason: reason },
    });

    const paidAmount = Math.max(0, payment.booking.paidAmount - payment.amount);
    const paymentStatus =
      paidAmount <= 0
        ? "UNPAID"
        : paidAmount >= payment.booking.total
          ? "PAID"
          : "PARTIAL";

    return tx.booking.update({
      where: { id: payment.bookingId },
      data: { paidAmount, paymentStatus },
    });
  });
}

// Kvitansiya uchun ma'lumot (chop etish shaklini keyin frontend'da qilamiz)
export async function getReceipt(paymentId: number) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      booking: {
        include: {
          client: true,
          items: { include: { service: { select: { name: true } } } },
        },
      },
    },
  });
  if (!payment) throw new HttpError(404, "To'lov topilmadi");

  const b = payment.booking;
  return {
    receiptNo: formatReceiptNo(payment.id),
    voided: payment.voidedAt !== null,
    paidAt: payment.paidAt,
    method: payment.method,
    isAdvance: payment.isAdvance,
    amount: payment.amount,
    client: {
      firstName: b.client.firstName,
      lastName: b.client.lastName,
      phone: b.client.phone,
    },
    booking: {
      id: b.id,
      startAt: b.startAt,
      endAt: b.endAt,
      total: b.total,
      paidAmount: b.paidAmount,
      remaining: b.total - b.paidAmount,
    },
    items: b.items.map((i) => ({
      name: i.service.name,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      lineTotal: i.lineTotal,
    })),
  };
}
