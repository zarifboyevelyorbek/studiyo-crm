import { Router } from "express";
import { z } from "zod";
import { HttpError } from "../lib/httpError";
import { normalizePhone } from "../lib/phone";
import { prisma } from "../lib/prisma";

export const clientsRouter = Router();

const idSchema = z.coerce.number().int().positive();

const phoneSchema = z
  .string()
  .refine((v) => normalizePhone(v) !== null, "Telefon raqami noto'g'ri")
  .transform((v) => normalizePhone(v) as string);

const clientSchema = z.object({
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  phone: phoneSchema,
  source: z
    .enum(["INSTAGRAM", "TELEGRAM", "REFERRAL", "WALK_IN", "OTHER"])
    .optional(),
  note: z.string().max(500).optional(),
});

function searchWhere(search: string) {
  const digits = search.replace(/\D/g, "");
  return {
    OR: [
      { firstName: { contains: search, mode: "insensitive" as const } },
      { lastName: { contains: search, mode: "insensitive" as const } },
      ...(digits ? [{ phone: { contains: digits } }] : []),
    ],
  };
}

const unitOf = (type: "HOURLY" | "FIXED") => (type === "HOURLY" ? "soat" : "ta");

// GET /api/v1/clients?search=ali  (bron formasidagi qidiruv uchun)
clientsRouter.get("/", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const clients = await prisma.client.findMany({
    where: search ? { adminId, ...searchWhere(search) } : { adminId },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    take: 50,
  });
  res.json(clients);
});

// GET /api/v1/clients/overview?search=&debtOnly=true  (hamma mijozlar, statistika bilan)
clientsRouter.get("/overview", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const q = z
    .object({
      search: z.string().trim().optional(),
      debtOnly: z.enum(["true", "false"]).optional(),
    })
    .parse(req.query);

  const now = new Date();
  const clients = await prisma.client.findMany({
    where: q.search ? { adminId, ...searchWhere(q.search) } : { adminId },
    include: {
      bookings: {
        where: { adminId, status: { notIn: ["CANCELLED", "NO_SHOW"] } },
        select: { startAt: true, total: true, paidAmount: true },
      },
    },
  });

  let rows = clients.map((c) => {
    const past = c.bookings.filter((b) => b.startAt <= now);
    const lastVisit = past.reduce<Date | null>(
      (m, b) => (m === null || b.startAt > m ? b.startAt : m),
      null,
    );
    return {
      id: c.id,
      firstName: c.firstName,
      lastName: c.lastName,
      phone: c.phone,
      telegramConnected: Boolean(c.telegramChatId),
      telegramUsername: c.telegramUsername,
      createdAt: c.createdAt,
      visits: past.length,
      upcoming: c.bookings.length - past.length,
      lastVisit,
      totalBilled: past.reduce((s, b) => s + b.total, 0),
      totalPaid: c.bookings.reduce((s, b) => s + b.paidAmount, 0),
      debt: past.reduce((s, b) => s + (b.total - b.paidAmount), 0),
    };
  });

  if (q.debtOnly === "true") rows = rows.filter((r) => r.debt > 0);

  // Yaqinda kelgan yoki qo'shilgan mijozlar yuqorida
  const recency = (r: (typeof rows)[number]) => (r.lastVisit ?? r.createdAt).getTime();
  rows.sort((a, b) => recency(b) - recency(a));

  res.json({
    items: rows,
    totalDebt: rows.reduce((s, r) => s + r.debt, 0),
  });
});

// GET /api/v1/clients/:id/history  (mijozning to'liq tarixi)
clientsRouter.get("/:id/history", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const id = idSchema.parse(req.params.id);
  const client = await prisma.client.findFirst({
    where: { id, adminId },
    include: {
      bookings: {
        orderBy: { startAt: "desc" },
        include: {
          items: {
            include: { service: { select: { name: true, pricingType: true } } },
          },
        },
      },
    },
  });
  if (!client) {
    res.status(404).json({ error: "Mijoz topilmadi" });
    return;
  }

  const now = new Date();
  const bookings = client.bookings.map((b) => {
    const counted = b.status !== "CANCELLED" && b.status !== "NO_SHOW";
    return {
      id: b.id,
      startAt: b.startAt,
      endAt: b.endAt,
      status: b.status,
      isPast: b.startAt <= now,
      counted,
      total: b.total,
      discount: b.discount,
      paidAmount: b.paidAmount,
      paymentStatus: b.paymentStatus,
      remaining: counted ? b.total - b.paidAmount : 0,
      items: b.items.map((i) => ({
        name: i.service.name,
        quantity: i.quantity,
        unit: unitOf(i.service.pricingType),
        lineTotal: i.lineTotal,
      })),
    };
  });

  const past = bookings.filter((b) => b.counted && b.isPast);
  const times = past.map((b) => b.startAt.getTime());

  res.json({
    client: {
      id: client.id,
      firstName: client.firstName,
      lastName: client.lastName,
      phone: client.phone,
      source: client.source,
      note: client.note,
      createdAt: client.createdAt,
    },
    summary: {
      visits: past.length,
      upcoming: bookings.filter(
        (b) => !b.isPast && (b.status === "PENDING" || b.status === "CONFIRMED"),
      ).length,
      totalBilled: past.reduce((s, b) => s + b.total, 0),
      totalPaid: bookings.filter((b) => b.counted).reduce((s, b) => s + b.paidAmount, 0),
      debt: past.reduce((s, b) => s + b.remaining, 0),
      firstVisit: times.length ? new Date(Math.min(...times)) : null,
      lastVisit: times.length ? new Date(Math.max(...times)) : null,
    },
    bookings: bookings.map(({ counted: _counted, ...rest }) => rest),
  });
});

// POST /api/v1/clients
clientsRouter.post("/", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const data = clientSchema.parse(req.body);
  const client = await prisma.client.create({ data: { ...data, adminId } });
  res.status(201).json(client);
});

// GET /api/v1/clients/:id
clientsRouter.get("/:id", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const id = idSchema.parse(req.params.id);
  const client = await prisma.client.findFirst({
    where: { id, adminId },
    include: { bookings: { orderBy: { startAt: "desc" }, take: 20 } },
  });
  if (!client) {
    res.status(404).json({ error: "Mijoz topilmadi" });
    return;
  }
  res.json(client);
});

// PATCH /api/v1/clients/:id
clientsRouter.patch("/:id", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const id = idSchema.parse(req.params.id);
  const data = clientSchema.partial().parse(req.body);
  const existing = await prisma.client.findFirst({ where: { id, adminId }, select: { id: true } });
  if (!existing) throw new HttpError(404, "Mijoz topilmadi");
  const client = await prisma.client.update({ where: { id }, data });
  res.json(client);
});
