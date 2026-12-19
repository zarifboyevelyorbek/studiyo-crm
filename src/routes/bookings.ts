import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { onBookingCancelled, onBookingRescheduled, scheduleBookingSms } from "../sms/smsService";
import {
  changeStatus,
  createBooking,
  rescheduleBooking,
} from "../services/bookingService";
import { addPayment } from "../services/paymentService";

export const bookingsRouter = Router();

const idSchema = z.coerce.number().int().positive();

const createSchema = z.object({
  clientId: z.number().int().positive(),
  startAt: z.coerce.date(),
  endAt: z.coerce.date(),
  items: z
    .array(
      z.object({
        serviceId: z.number().int().positive(),
        quantity: z.number().int().positive().optional(),
      }),
    )
    .min(1),
  discount: z.number().int().min(0).default(0),
  allowOverlap: z.boolean().default(false), // faqat admin ataylab yoqadi
  note: z.string().max(500).optional(),
});

const listSchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

const statusSchema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "COMPLETED", "NO_SHOW", "CANCELLED"]),
});

const paymentSchema = z.object({
  amount: z.number().int().positive(),
  method: z.enum(["CASH", "CARD", "TRANSFER"]),
  isAdvance: z.boolean().default(false),
  note: z.string().max(300).optional(),
});

// GET /api/v1/bookings?from=2027-10-01&to=2027-10-08  (kalendar uchun)
bookingsRouter.get("/", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const q = listSchema.parse(req.query);

  const tashkentDate = new Date(Date.now() + 5 * 3_600_000).toISOString().slice(0, 10);
  const from = q.from ?? new Date(`${tashkentDate}T00:00:00+05:00`);
  const to = q.to ?? new Date(from.getTime() + 30 * 24 * 3600 * 1000);

  const bookings = await prisma.booking.findMany({
    where: { adminId, startAt: { gte: from, lt: to } },
    orderBy: { startAt: "asc" },
    include: {
      client: {
        select: { id: true, firstName: true, lastName: true, phone: true },
      },
      items: { include: { service: { select: { name: true } } } },
    },
  });
  res.json(bookings);
});

// POST /api/v1/bookings
bookingsRouter.post("/", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const data = createSchema.parse(req.body);
  const booking = await createBooking(adminId, data);
  await scheduleBookingSms(booking.id); // tasdiq va eslatma SMS
  res.status(201).json(booking);
});

// GET /api/v1/bookings/:id
bookingsRouter.get("/:id", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const id = idSchema.parse(req.params.id);
  const booking = await prisma.booking.findFirst({
    where: { id, adminId },
    include: {
      client: true,
      items: { include: { service: true } },
      payments: { orderBy: { paidAt: "asc" } },
    },
  });
  if (!booking) {
    res.status(404).json({ error: "Bron topilmadi" });
    return;
  }
  res.json(booking);
});

// GET /api/v1/bookings/:id/sms  (shu bron bo'yicha SMS'lar tarixi)
bookingsRouter.get("/:id/sms", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const id = idSchema.parse(req.params.id);
  const logs = await prisma.smsLog.findMany({
    where: { bookingId: id, adminId },
    orderBy: { scheduledAt: "asc" },
  });
  res.json(logs);
});

// PATCH /api/v1/bookings/:id/status
bookingsRouter.patch("/:id/status", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const id = idSchema.parse(req.params.id);
  const { status } = statusSchema.parse(req.body);
  const prev = await prisma.booking.findFirst({
    where: { id, adminId },
    select: { status: true },
  });
  const updated = await changeStatus(adminId, id, status);
  if (status === "CANCELLED" && prev?.status !== "CANCELLED") {
    await onBookingCancelled(id);
  }
  res.json(updated);
});

// POST /api/v1/bookings/:id/payments
bookingsRouter.post("/:id/payments", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const id = idSchema.parse(req.params.id);
  const data = paymentSchema.parse(req.body);
  res.status(201).json(await addPayment(adminId, id, data));
});

const rescheduleSchema = z.object({
  startAt: z.coerce.date(),
  endAt: z.coerce.date(),
  allowOverlap: z.boolean().default(false),
  note: z.string().max(500).optional(),
});

// PATCH /api/v1/bookings/:id  (vaqtni ko'chirish)
bookingsRouter.patch("/:id", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const id = idSchema.parse(req.params.id);
  const data = rescheduleSchema.parse(req.body);
  const booking = await rescheduleBooking(adminId, id, data);
  await onBookingRescheduled(id);
  res.json(booking);
});
