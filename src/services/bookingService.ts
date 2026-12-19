import { HttpError } from "../lib/httpError";
import { prisma } from "../lib/prisma";

type Db = Pick<typeof prisma, "booking">;

export type BookingStatusValue =
  | "PENDING"
  | "CONFIRMED"
  | "COMPLETED"
  | "NO_SHOW"
  | "CANCELLED";

// Berilgan oraliqda faol (kutilmoqda/tasdiqlangan) bron bormi?
// Ketma-ket bronlar (biri 17:00 da tugab, ikkinchisi 17:00 da boshlansa) to'qnashuv emas.
export async function findConflict(
  db: Db,
  adminId: number,
  startAt: Date,
  endAt: Date,
  excludeId?: number,
) {
  return db.booking.findFirst({
    where: {
      adminId,
      status: { in: ["PENDING", "CONFIRMED"] },
      startAt: { lt: endAt },
      endAt: { gt: startAt },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: {
      id: true,
      startAt: true,
      endAt: true,
      client: { select: { firstName: true, lastName: true } },
    },
  });
}

function conflictError(c: NonNullable<Awaited<ReturnType<typeof findConflict>>>) {
  return new HttpError(
    409,
    `Bu vaqt band: ${c.client.firstName} ${c.client.lastName}`,
    { bookingId: c.id, startAt: c.startAt, endAt: c.endAt },
  );
}

export interface CreateBookingInput {
  clientId: number;
  startAt: Date;
  endAt: Date;
  items: { serviceId: number; quantity?: number }[];
  discount: number;
  allowOverlap: boolean;
  note?: string;
}

export async function createBooking(adminId: number, input: CreateBookingInput) {
  if (input.endAt <= input.startAt) {
    throw new HttpError(400, "Tugash vaqti boshlanish vaqtidan keyin bo'lishi kerak");
  }

  // Soatbay xizmatlar uchun soat = bron davomiyligi (yuqoriga yaxlitlanadi)
  const hours = Math.max(
    1,
    Math.ceil((input.endAt.getTime() - input.startAt.getTime()) / 3_600_000),
  );

  return prisma.$transaction(async (tx) => {
    // Bir vaqtda kelgan ikki so'rov navbat bilan bajarilsin (to'qnashuv chiqmasligi uchun)
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(4242)`;

    const client = await tx.client.findFirst({ where: { id: input.clientId, adminId } });
    if (!client) throw new HttpError(404, "Mijoz topilmadi");

    const ids = [...new Set(input.items.map((i) => i.serviceId))];
    const services = await tx.service.findMany({
      where: { id: { in: ids }, adminId, isActive: true },
    });
    if (services.length !== ids.length) {
      throw new HttpError(400, "Xizmatlardan biri topilmadi yoki faol emas");
    }

    const lines = input.items.map((item) => {
      const service = services.find((s) => s.id === item.serviceId)!;
      const quantity =
        service.pricingType === "HOURLY" ? hours : (item.quantity ?? 1);
      return {
        serviceId: service.id,
        quantity,
        unitPrice: service.price,
        lineTotal: quantity * service.price,
      };
    });

    const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
    if (input.discount > subtotal) {
      throw new HttpError(400, "Chegirma jami summadan katta bo'lishi mumkin emas");
    }

    if (!input.allowOverlap) {
      const conflict = await findConflict(tx, adminId, input.startAt, input.endAt);
      if (conflict) throw conflictError(conflict);
    }

    return tx.booking.create({
      data: {
        adminId,
        clientId: input.clientId,
        startAt: input.startAt,
        endAt: input.endAt,
        allowOverlap: input.allowOverlap,
        subtotal,
        discount: input.discount,
        total: subtotal - input.discount,
        note: input.note,
        items: { create: lines },
      },
      include: {
        client: true,
        items: { include: { service: { select: { name: true } } } },
      },
    });
  });
}

export async function changeStatus(adminId: number, id: number, status: BookingStatusValue) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(4242)`;

    const booking = await tx.booking.findFirst({ where: { id, adminId } });
    if (!booking) throw new HttpError(404, "Bron topilmadi");

    const wasActive = booking.status === "PENDING" || booking.status === "CONFIRMED";
    const willBeActive = status === "PENDING" || status === "CONFIRMED";

    // Bekor qilingan bronni qayta tiklasak, vaqt band bo'lib qolgan bo'lishi mumkin
    if (!wasActive && willBeActive && !booking.allowOverlap) {
      const conflict = await findConflict(tx, adminId, booking.startAt, booking.endAt, id);
      if (conflict) throw conflictError(conflict);
    }

    return tx.booking.update({ where: { id }, data: { status } });
  });
}

export interface RescheduleInput {
  startAt: Date;
  endAt: Date;
  allowOverlap: boolean;
  note?: string;
}

// Bronni boshqa vaqtga ko'chiradi. Soatbay xizmat narxi yangi davomiylikka qarab qayta hisoblanadi.
export async function rescheduleBooking(adminId: number, id: number, input: RescheduleInput) {
  if (input.endAt <= input.startAt) {
    throw new HttpError(400, "Tugash vaqti boshlanish vaqtidan keyin bo'lishi kerak");
  }
  const hours = Math.max(
    1,
    Math.ceil((input.endAt.getTime() - input.startAt.getTime()) / 3_600_000),
  );

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(4242)`;

    const booking = await tx.booking.findFirst({
      where: { id, adminId },
      include: { items: { include: { service: { select: { pricingType: true } } } } },
    });
    if (!booking) throw new HttpError(404, "Bron topilmadi");
    if (booking.status !== "PENDING" && booking.status !== "CONFIRMED") {
      throw new HttpError(400, "Faqat kutilayotgan yoki tasdiqlangan bronni ko'chirish mumkin");
    }

    const allowOverlap = input.allowOverlap;
    if (!allowOverlap) {
      const conflict = await findConflict(tx, adminId, input.startAt, input.endAt, id);
      if (conflict) throw conflictError(conflict);
    }

    let subtotal = 0;
    for (const it of booking.items) {
      const quantity = it.service.pricingType === "HOURLY" ? hours : it.quantity;
      const lineTotal = quantity * it.unitPrice;
      subtotal += lineTotal;
      if (quantity !== it.quantity) {
        await tx.bookingItem.update({ where: { id: it.id }, data: { quantity, lineTotal } });
      }
    }

    const discount = Math.min(booking.discount, subtotal);
    const total = subtotal - discount;
    if (total < booking.paidAmount) {
      throw new HttpError(
        400,
        "Yangi narx allaqachon to'langan summadan kam. Avval to'lovni tuzating.",
        { total, paidAmount: booking.paidAmount },
      );
    }
    const paymentStatus =
      booking.paidAmount <= 0 ? "UNPAID" : booking.paidAmount >= total ? "PAID" : "PARTIAL";

    return tx.booking.update({
      where: { id },
      data: {
        startAt: input.startAt,
        endAt: input.endAt,
        allowOverlap,
        subtotal,
        discount,
        total,
        paymentStatus,
        note: input.note ?? booking.note,
      },
    });
  });
}
