import { HttpError } from "../lib/httpError";
import { prisma } from "../lib/prisma";

// ---------- Hisoblar va qoldiqlar ----------

export async function getAccountsWithBalances(adminId: number) {
  const [accounts, txs] = await Promise.all([
    prisma.account.findMany({ where: { adminId }, orderBy: { id: "asc" } }),
    prisma.transaction.findMany({
      where: { adminId, voidedAt: null },
      select: { type: true, amount: true, accountId: true, toAccountId: true },
    }),
  ]);

  const delta = new Map<number, number>();
  const add = (id: number, n: number) => delta.set(id, (delta.get(id) ?? 0) + n);

  for (const t of txs) {
    if (t.type === "INCOME") {
      add(t.accountId, t.amount);
    } else if (t.type === "EXPENSE") {
      add(t.accountId, -t.amount);
    } else {
      add(t.accountId, -t.amount);
      if (t.toAccountId !== null) add(t.toAccountId, t.amount);
    }
  }

  return accounts.map((a) => ({
    ...a,
    balance: a.openingBalance + (delta.get(a.id) ?? 0),
  }));
}

// ---------- Kirim, chiqim, o'tkazma ----------

export interface TransactionInput {
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  amount: number;
  accountId: number;
  toAccountId?: number;
  categoryId?: number;
  occurredAt?: Date;
  counterparty?: string;
  note?: string;
}

export async function createTransaction(adminId: number, input: TransactionInput) {
  const account = await prisma.account.findFirst({ where: { id: input.accountId, adminId } });
  if (!account || !account.isActive) {
    throw new HttpError(400, "Hisob topilmadi yoki faol emas");
  }

  if (input.type === "TRANSFER") {
    if (!input.toAccountId || input.toAccountId === input.accountId) {
      throw new HttpError(400, "O'tkazma uchun boshqa hisobni tanlang");
    }
    const to = await prisma.account.findFirst({ where: { id: input.toAccountId, adminId } });
    if (!to || !to.isActive) {
      throw new HttpError(400, "Qabul qiluvchi hisob topilmadi yoki faol emas");
    }
  } else {
    if (!input.categoryId) throw new HttpError(400, "Kategoriyani tanlang");
    const category = await prisma.category.findFirst({
      where: { id: input.categoryId, adminId },
    });
    if (!category || category.kind !== input.type) {
      throw new HttpError(400, "Kategoriya turi (kirim/chiqim) mos kelmaydi");
    }
  }

  const isTransfer = input.type === "TRANSFER";
  return prisma.transaction.create({
    data: {
      adminId,
      type: input.type,
      amount: input.amount,
      accountId: input.accountId,
      toAccountId: isTransfer ? input.toAccountId : null,
      categoryId: isTransfer ? null : input.categoryId,
      occurredAt: input.occurredAt ?? new Date(),
      counterparty: input.counterparty,
      note: input.note,
    },
    include: { account: true, toAccount: true, category: true },
  });
}

// Yozuv o'chirilmaydi, sababi bilan bekor qilinadi
export async function voidTransaction(adminId: number, id: number, reason: string) {
  const t = await prisma.transaction.findFirst({ where: { id, adminId } });
  if (!t) throw new HttpError(404, "Yozuv topilmadi");
  if (t.voidedAt) throw new HttpError(400, "Yozuv allaqachon bekor qilingan");
  if (t.paymentId !== null) {
    throw new HttpError(
      400,
      "Bu yozuv mijoz to'lovidan yaratilgan. To'lovning o'zini bekor qiling.",
    );
  }
  return prisma.transaction.update({
    where: { id },
    data: { voidedAt: new Date(), voidReason: reason },
  });
}

export interface TransactionFilter {
  from?: Date;
  to?: Date;
  type?: "INCOME" | "EXPENSE" | "TRANSFER";
  accountId?: number;
}

export async function listTransactions(adminId: number, f: TransactionFilter) {
  return prisma.transaction.findMany({
    where: {
      adminId,
      type: f.type,
      ...(f.accountId
        ? { OR: [{ accountId: f.accountId }, { toAccountId: f.accountId }] }
        : {}),
      occurredAt: { gte: f.from, lt: f.to },
    },
    orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
    take: 200,
    include: { account: true, toAccount: true, category: true },
  });
}

// ---------- Hisobotlar ----------

export async function getSummary(adminId: number, from: Date, to: Date) {
  const rows = await prisma.transaction.findMany({
    where: {
      adminId,
      voidedAt: null,
      type: { in: ["INCOME", "EXPENSE"] },
      occurredAt: { gte: from, lt: to },
    },
    include: {
      category: { select: { name: true } },
      account: { select: { name: true } },
    },
  });

  let income = 0;
  let expense = 0;
  const byCategory = new Map<
    string,
    { type: "INCOME" | "EXPENSE"; category: string; total: number }
  >();
  const incomeByAccount = new Map<string, number>();

  for (const r of rows) {
    const type = r.type === "INCOME" ? "INCOME" : "EXPENSE";
    const category = r.category?.name ?? "Kategoriyasiz";

    if (type === "INCOME") {
      income += r.amount;
      incomeByAccount.set(
        r.account.name,
        (incomeByAccount.get(r.account.name) ?? 0) + r.amount,
      );
    } else {
      expense += r.amount;
    }

    const key = `${type}:${category}`;
    const cur = byCategory.get(key) ?? { type, category, total: 0 };
    cur.total += r.amount;
    byCategory.set(key, cur);
  }

  const categories = [...byCategory.values()].sort((a, b) => b.total - a.total);

  return {
    from,
    to,
    income,
    expense,
    net: income - expense,
    incomeByCategory: categories.filter((c) => c.type === "INCOME"),
    expenseByCategory: categories.filter((c) => c.type === "EXPENSE"),
    incomeByAccount: [...incomeByAccount.entries()].map(([account, total]) => ({
      account,
      total,
    })),
  };
}

// Mijozlar qarzi: vaqti o'tib ketgan, lekin to'liq to'lanmagan bronlar
export async function getDebts(adminId: number) {
  const bookings = await prisma.booking.findMany({
    where: {
      adminId,
      status: { notIn: ["CANCELLED", "NO_SHOW"] },
      paymentStatus: { in: ["UNPAID", "PARTIAL"] },
      total: { gt: 0 },
      startAt: { lte: new Date() },
    },
    orderBy: { startAt: "asc" },
    include: {
      client: {
        select: { id: true, firstName: true, lastName: true, phone: true },
      },
    },
  });

  const items = bookings.map((b) => ({
    bookingId: b.id,
    startAt: b.startAt,
    client: b.client,
    total: b.total,
    paid: b.paidAmount,
    remaining: b.total - b.paidAmount,
  }));

  return {
    totalRemaining: items.reduce((sum, i) => sum + i.remaining, 0),
    items,
  };
}
