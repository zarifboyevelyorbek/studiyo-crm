import { prisma } from "../lib/prisma";
import { getDebts } from "./financeService";

const TZ_MS = 5 * 3600 * 1000; // Toshkent: UTC+5
const DAY_MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, "0");
const round1 = (n: number) => Math.round(n * 10) / 10;
const minutesBetween = (a: Date, b: Date) => Math.max(0, (b.getTime() - a.getTime()) / 60_000);
const tashkentDay = (d: Date) => new Date(d.getTime() + TZ_MS).toISOString().slice(0, 10);

function monthRange(year: number, month: number) {
  const from = new Date(`${year}-${pad(month)}-01T00:00:00+05:00`);
  const ny = month === 12 ? year + 1 : year;
  const nm = month === 12 ? 1 : month + 1;
  const to = new Date(`${ny}-${pad(nm)}-01T00:00:00+05:00`);
  return { from, to };
}

// Bir davr uchun asosiy ko'rsatkichlar
async function computePeriod(adminId: number, from: Date, to: Date) {
  const [bookings, txs, newClients] = await Promise.all([
    prisma.booking.findMany({
      where: { adminId, startAt: { gte: from, lt: to } },
      include: {
        client: { select: { id: true, firstName: true, lastName: true, phone: true } },
        items: { include: { service: { select: { name: true } } } },
      },
    }),
    prisma.transaction.findMany({
      where: {
        adminId,
        voidedAt: null,
        type: { in: ["INCOME", "EXPENSE"] },
        occurredAt: { gte: from, lt: to },
      },
      select: { type: true, amount: true, occurredAt: true },
    }),
    prisma.client.count({ where: { adminId, createdAt: { gte: from, lt: to } } }),
  ]);

  // "Kelgan" bronlar: bekor qilinmagan va "kelmadi" emas
  const served = bookings.filter((b) => b.status !== "CANCELLED" && b.status !== "NO_SHOW");

  const turnover = served.reduce((s, b) => s + b.total, 0);
  const discounts = served.reduce((s, b) => s + b.discount, 0);
  const minutes = served.reduce((s, b) => s + minutesBetween(b.startAt, b.endAt), 0);

  let collected = 0;
  let expenses = 0;
  for (const t of txs) {
    if (t.type === "INCOME") collected += t.amount;
    else expenses += t.amount;
  }

  const kpi = {
    bookings: served.length,
    clients: new Set(served.map((b) => b.clientId)).size,
    newClients,
    hours: round1(minutes / 60),
    turnover,
    discounts,
    collected,
    expenses,
    net: collected - expenses,
    avgCheck: served.length ? Math.round(turnover / served.length) : 0,
    noShows: bookings.filter((b) => b.status === "NO_SHOW").length,
    cancelled: bookings.filter((b) => b.status === "CANCELLED").length,
  };

  return { kpi, served, txs };
}

// Oylik hisobot: monthStr = "2026-12"
export async function getMonthReport(adminId: number, monthStr: string) {
  const [y, m] = monthStr.split("-").map(Number);
  const { from, to } = monthRange(y, m);
  const prev = monthRange(m === 1 ? y - 1 : y, m === 1 ? 12 : m - 1);

  const [current, previous, debts] = await Promise.all([
    computePeriod(adminId, from, to),
    computePeriod(adminId, prev.from, prev.to),
    getDebts(adminId),
  ]);
  const { kpi, served, txs } = current;

  // Xizmatlar bo'yicha
  const svc = new Map<string, { name: string; count: number; revenue: number }>();
  for (const b of served) {
    const seen = new Set<string>();
    for (const it of b.items) {
      const name = it.service.name;
      const row = svc.get(name) ?? { name, count: 0, revenue: 0 };
      row.revenue += it.lineTotal;
      if (!seen.has(name)) {
        row.count += 1;
        seen.add(name);
      }
      svc.set(name, row);
    }
  }
  const byService = [...svc.values()].sort((a, b) => b.revenue - a.revenue);

  // Eng ko'p to'laydigan mijozlar
  const cl = new Map<
    number,
    { id: number; name: string; phone: string; visits: number; total: number }
  >();
  for (const b of served) {
    const row = cl.get(b.clientId) ?? {
      id: b.clientId,
      name: `${b.client.firstName} ${b.client.lastName}`,
      phone: b.client.phone,
      visits: 0,
      total: 0,
    };
    row.visits += 1;
    row.total += b.total;
    cl.set(b.clientId, row);
  }
  const topClients = [...cl.values()].sort((a, b) => b.total - a.total).slice(0, 5);

  // Kunlik ma'lumot (oyning barcha kunlari)
  const days = new Map<string, { date: string; turnover: number; collected: number; expenses: number }>();
  for (let t = from.getTime(); t < to.getTime(); t += DAY_MS) {
    const d = tashkentDay(new Date(t));
    days.set(d, { date: d, turnover: 0, collected: 0, expenses: 0 });
  }
  for (const b of served) {
    const row = days.get(tashkentDay(b.startAt));
    if (row) row.turnover += b.total;
  }
  for (const t of txs) {
    const row = days.get(tashkentDay(t.occurredAt));
    if (!row) continue;
    if (t.type === "INCOME") row.collected += t.amount;
    else row.expenses += t.amount;
  }

  return {
    month: monthStr,
    kpi,
    previous: previous.kpi,
    debt: { total: debts.totalRemaining, count: debts.items.length },
    byService,
    topClients,
    daily: [...days.values()],
  };
}

// Yillik jadval: 12 oy
export async function getYearReport(adminId: number, year: number) {
  const from = new Date(`${year}-01-01T00:00:00+05:00`);
  const to = new Date(`${year + 1}-01-01T00:00:00+05:00`);

  const [bookings, txs, clients] = await Promise.all([
    prisma.booking.findMany({
      where: { adminId, startAt: { gte: from, lt: to }, status: { notIn: ["CANCELLED", "NO_SHOW"] } },
      select: { clientId: true, startAt: true, endAt: true, total: true },
    }),
    prisma.transaction.findMany({
      where: {
        adminId,
        voidedAt: null,
        type: { in: ["INCOME", "EXPENSE"] },
        occurredAt: { gte: from, lt: to },
      },
      select: { type: true, amount: true, occurredAt: true },
    }),
    prisma.client.findMany({
      where: { adminId, createdAt: { gte: from, lt: to } },
      select: { createdAt: true },
    }),
  ]);

  const monthOf = (d: Date) => new Date(d.getTime() + TZ_MS).getUTCMonth();
  const months = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    bookings: 0,
    clientIds: new Set<number>(),
    newClients: 0,
    minutes: 0,
    turnover: 0,
    collected: 0,
    expenses: 0,
  }));
  const allClients = new Set<number>();

  for (const b of bookings) {
    const row = months[monthOf(b.startAt)];
    row.bookings += 1;
    row.clientIds.add(b.clientId);
    row.minutes += minutesBetween(b.startAt, b.endAt);
    row.turnover += b.total;
    allClients.add(b.clientId);
  }
  for (const t of txs) {
    const row = months[monthOf(t.occurredAt)];
    if (t.type === "INCOME") row.collected += t.amount;
    else row.expenses += t.amount;
  }
  for (const c of clients) months[monthOf(c.createdAt)].newClients += 1;

  const rows = months.map((m) => ({
    month: m.month,
    bookings: m.bookings,
    clients: m.clientIds.size,
    newClients: m.newClients,
    hours: round1(m.minutes / 60),
    turnover: m.turnover,
    collected: m.collected,
    expenses: m.expenses,
    net: m.collected - m.expenses,
  }));

  const sum = (pick: (r: (typeof rows)[number]) => number) =>
    rows.reduce((s, r) => s + pick(r), 0);

  const totals = {
    bookings: sum((r) => r.bookings),
    clients: allClients.size, // yil davomida turli mijozlar soni
    newClients: sum((r) => r.newClients),
    hours: round1(sum((r) => r.hours)),
    turnover: sum((r) => r.turnover),
    collected: sum((r) => r.collected),
    expenses: sum((r) => r.expenses),
    net: sum((r) => r.net),
  };

  return { year, months: rows, totals };
}

// Kunlik hisobot: dateStr = "2026-12-12"
export async function getDayReport(adminId: number, dateStr: string) {
  const from = new Date(`${dateStr}T00:00:00+05:00`);
  const to = new Date(from.getTime() + DAY_MS);

  const [bookings, payments] = await Promise.all([
    prisma.booking.findMany({
      where: { adminId, startAt: { gte: from, lt: to }, status: { not: "CANCELLED" } },
      orderBy: { startAt: "asc" },
      include: {
        client: { select: { id: true, firstName: true, lastName: true, phone: true } },
        items: { include: { service: { select: { name: true, pricingType: true } } } },
      },
    }),
    prisma.payment.findMany({
      where: { adminId, voidedAt: null, paidAt: { gte: from, lt: to } },
      orderBy: { paidAt: "asc" },
      include: {
        booking: {
          include: { client: { select: { id: true, firstName: true, lastName: true } } },
        },
      },
    }),
  ]);

  // "Kelgan": bekor qilinmagan va "kelmadi" emas
  const came = bookings.filter((b) => b.status !== "NO_SHOW");

  const minutes = came.reduce((s, b) => s + minutesBetween(b.startAt, b.endAt), 0);
  const billed = came.reduce((s, b) => s + b.total, 0);
  const remaining = came.reduce((s, b) => s + (b.total - b.paidAmount), 0);

  let collected = 0;
  const byMethod = { CASH: 0, CARD: 0, TRANSFER: 0 };
  for (const p of payments) {
    collected += p.amount;
    byMethod[p.method] += p.amount;
  }

  const svc = new Map<string, { name: string; count: number; revenue: number }>();
  for (const b of came) {
    const seen = new Set<string>();
    for (const it of b.items) {
      const name = it.service.name;
      const row = svc.get(name) ?? { name, count: 0, revenue: 0 };
      row.revenue += it.lineTotal;
      if (!seen.has(name)) {
        row.count += 1;
        seen.add(name);
      }
      svc.set(name, row);
    }
  }

  return {
    date: dateStr,
    summary: {
      visitors: new Set(came.map((b) => b.clientId)).size,
      bookings: came.length,
      noShows: bookings.length - came.length,
      hours: round1(minutes / 60),
      billed,
      collected,
      byMethod,
      remaining,
    },
    byService: [...svc.values()].sort((a, b) => b.revenue - a.revenue),
    visits: bookings.map((b) => ({
      bookingId: b.id,
      startAt: b.startAt,
      endAt: b.endAt,
      status: b.status,
      client: {
        id: b.client.id,
        name: `${b.client.firstName} ${b.client.lastName}`,
        phone: b.client.phone,
      },
      items: b.items.map((i) => ({
        name: i.service.name,
        quantity: i.quantity,
        unit: i.service.pricingType === "HOURLY" ? "soat" : "ta",
        lineTotal: i.lineTotal,
      })),
      total: b.total,
      paidAmount: b.paidAmount,
      remaining: b.status === "NO_SHOW" ? 0 : b.total - b.paidAmount,
      paymentStatus: b.paymentStatus,
    })),
    payments: payments.map((p) => ({
      id: p.id,
      paidAt: p.paidAt,
      amount: p.amount,
      method: p.method,
      isAdvance: p.isAdvance,
      bookingId: p.bookingId,
      clientId: p.booking.client.id,
      clientName: `${p.booking.client.firstName} ${p.booking.client.lastName}`,
    })),
  };
}
