import { Router } from "express";
import { z } from "zod";
import { HttpError } from "../lib/httpError";
import { prisma } from "../lib/prisma";
import {
  createTransaction,
  getAccountsWithBalances,
  getDebts,
  getSummary,
  listTransactions,
  voidTransaction,
} from "../services/financeService";
import { getReceipt, voidPayment } from "../services/paymentService";
import { getDayReport, getMonthReport, getYearReport } from "../services/reportService";

export const financeRouter = Router();

const idSchema = z.coerce.number().int().positive();
const typeSchema = z.enum(["INCOME", "EXPENSE", "TRANSFER"]);
const voidSchema = z.object({ reason: z.string().trim().min(3).max(200) });

// ----- Hisoblar -----
financeRouter.get("/accounts", async (_req, res) => {
  const adminId = res.locals.adminId as number;
  res.json(await getAccountsWithBalances(adminId));
});

financeRouter.patch("/accounts/:id", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const id = idSchema.parse(req.params.id);
  const data = z
    .object({
      name: z.string().trim().min(1).optional(),
      openingBalance: z.number().int().optional(),
      isActive: z.boolean().optional(),
    })
    .parse(req.body);
  const existing = await prisma.account.findFirst({ where: { id, adminId }, select: { id: true } });
  if (!existing) throw new HttpError(404, "Hisob topilmadi");
  res.json(await prisma.account.update({ where: { id }, data }));
});

// ----- Kategoriyalar -----
financeRouter.get("/categories", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const kind = z.enum(["INCOME", "EXPENSE"]).optional().parse(req.query.kind);
  res.json(
    await prisma.category.findMany({
      where: { adminId, kind, isActive: true },
      orderBy: { id: "asc" },
    }),
  );
});

financeRouter.post("/categories", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const data = z
    .object({
      name: z.string().trim().min(1),
      kind: z.enum(["INCOME", "EXPENSE"]),
    })
    .parse(req.body);
  res.status(201).json(await prisma.category.create({ data: { ...data, adminId } }));
});

// ----- Kirim / chiqim / o'tkazma -----
financeRouter.get("/transactions", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const q = z
    .object({
      from: z.coerce.date().optional(),
      to: z.coerce.date().optional(),
      type: typeSchema.optional(),
      accountId: z.coerce.number().int().positive().optional(),
    })
    .parse(req.query);
  res.json(await listTransactions(adminId, q));
});

financeRouter.post("/transactions", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const data = z
    .object({
      type: typeSchema,
      amount: z.number().int().positive(),
      accountId: z.number().int().positive(),
      toAccountId: z.number().int().positive().optional(),
      categoryId: z.number().int().positive().optional(),
      occurredAt: z.coerce.date().optional(),
      counterparty: z.string().trim().max(120).optional(),
      note: z.string().trim().max(300).optional(),
    })
    .parse(req.body);
  res.status(201).json(await createTransaction(adminId, data));
});

financeRouter.post("/transactions/:id/void", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const id = idSchema.parse(req.params.id);
  const { reason } = voidSchema.parse(req.body);
  res.json(await voidTransaction(adminId, id, reason));
});

// ----- To'lovlar -----
financeRouter.post("/payments/:id/void", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const id = idSchema.parse(req.params.id);
  const { reason } = voidSchema.parse(req.body);
  res.json(await voidPayment(adminId, id, reason));
});

financeRouter.get("/payments/:id/receipt", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const id = idSchema.parse(req.params.id);
  res.json(await getReceipt(adminId, id));
});

// ----- Hisobotlar -----
// Sana berilmasa, joriy oy olinadi
financeRouter.get("/reports/summary", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const q = z
    .object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() })
    .parse(req.query);

  const [y, m] = new Date(Date.now() + 5 * 3_600_000)
    .toISOString()
    .slice(0, 7)
    .split("-")
    .map(Number);
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  const pad = (n: number) => String(n).padStart(2, "0");
  const from = q.from ?? new Date(`${y}-${pad(m)}-01T00:00:00+05:00`);
  const to = q.to ?? new Date(`${ny}-${pad(nm)}-01T00:00:00+05:00`);
  res.json(await getSummary(adminId, from, to));
});

financeRouter.get("/reports/debts", async (_req, res) => {
  const adminId = res.locals.adminId as number;
  res.json(await getDebts(adminId));
});

// ----- Oylik va yillik monitoring -----
financeRouter.get("/reports/month", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const { month } = z
    .object({
      month: z.string().regex(/^[0-9]{4}-(0[1-9]|1[0-2])$/, "Oy YYYY-MM ko'rinishida bo'lsin"),
    })
    .parse(req.query);
  res.json(await getMonthReport(adminId, month));
});

financeRouter.get("/reports/year", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const { year } = z
    .object({ year: z.coerce.number().int().min(2000).max(2100) })
    .parse(req.query);
  res.json(await getYearReport(adminId, year));
});

financeRouter.get("/reports/day", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const { date } = z
    .object({
      date: z
        .string()
        .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/, "Sana YYYY-MM-DD ko'rinishida bo'lsin")
        .refine((d) => {
          const parsed = new Date(`${d}T00:00:00+05:00`);
          return (
            !Number.isNaN(parsed.getTime()) &&
            new Date(parsed.getTime() + 5 * 3_600_000).toISOString().slice(0, 10) === d
          );
        }, "Sana noto'g'ri"),
    })
    .parse(req.query);
  res.json(await getDayReport(adminId, date));
});
