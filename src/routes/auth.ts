import bcrypt from "bcryptjs";
import { Router } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../env";
import { seedAdminDefaults } from "../lib/bootstrap";
import { prisma } from "../lib/prisma";
import { requireAuth, requireSuperAdmin } from "../middleware/auth";

export const authRouter = Router();

const loginSchema = z.object({
  login: z.string().min(1),
  password: z.string().min(1),
});

// POST /api/v1/auth/login
authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Login va parol kerak" });
    return;
  }

  const admin = await prisma.admin.findUnique({
    where: { login: parsed.data.login },
  });
  const passwordOk =
    admin !== null &&
    (await bcrypt.compare(parsed.data.password, admin.passwordHash));

  if (!admin || !passwordOk) {
    res.status(401).json({ error: "Login yoki parol noto'g'ri" });
    return;
  }
  if (!admin.isActive) {
    res.status(403).json({ error: "Hisobingiz bloklangan. Superadminga murojaat qiling." });
    return;
  }

  const shouldBeSuperAdmin =
    admin.role !== "SUPERADMIN" &&
    (admin.login.toLowerCase() === env.ADMIN_LOGIN.toLowerCase() ||
      (await prisma.admin.count({ where: { role: "SUPERADMIN" } })) === 0);

  const now = new Date();
  const updated = await prisma.admin.update({
    where: { id: admin.id },
    data: {
      lastLoginAt: now,
      lastSeenAt: now,
      loginCount: { increment: 1 },
      ...(shouldBeSuperAdmin ? { role: "SUPERADMIN" } : {}),
    },
    select: { id: true, login: true, role: true },
  });

  const token = jwt.sign({ sub: String(updated.id) }, env.JWT_SECRET, {
    expiresIn: "7d",
  });
  res.json({ token, admin: updated });
});

const registerSchema = z.object({
  login: z
    .string()
    .trim()
    .min(3, "Login kamida 3 belgi bo'lsin")
    .max(50)
    .regex(/^[a-zA-Z0-9._-]+$/, "Login faqat harf, raqam va . _ - dan iborat bo'lsin"),
  password: z.string().min(8, "Parol kamida 8 belgi bo'lsin").max(100),
});

// POST /api/v1/auth/register  (yangi foydalanuvchi ro'yxatdan o'tishi)
authRouter.post("/register", async (req, res) => {
  const { login, password } = registerSchema.parse(req.body);
  const exists = await prisma.admin.findUnique({ where: { login } });
  if (exists) {
    res.status(409).json({ error: "Bu login allaqachon band" });
    return;
  }
  const now = new Date();
  const passwordHash = await bcrypt.hash(password, 10);
  const created = await prisma.$transaction(async (tx) => {
    const admin = await tx.admin.create({
      data: {
        login,
        passwordHash,
        role: "ADMIN",
        isActive: true,
        loginCount: 1,
        lastLoginAt: now,
        lastSeenAt: now,
      },
      select: { id: true, login: true, role: true },
    });
    await seedAdminDefaults(tx, admin.id);
    return admin;
  });
  const token = jwt.sign({ sub: String(created.id) }, env.JWT_SECRET, {
    expiresIn: "7d",
  });
  res.status(201).json({ token, admin: created });
});

// POST /api/v1/auth/error-report  (foydalanuvchi ilovasidagi xatolarni qayd etish)
authRouter.post("/error-report", requireAuth, async (req, res) => {
  const data = z
    .object({
      path: z.string().max(200).optional(),
      method: z.string().max(16).optional(),
      status: z.number().int().optional(),
      message: z.string().trim().min(1).max(500),
      details: z.string().max(1000).optional(),
    })
    .parse(req.body);

  await prisma.userErrorLog.create({
    data: {
      adminId: res.locals.adminId,
      login: res.locals.adminLogin,
      path: data.path,
      method: data.method,
      status: data.status,
      message: data.message,
      details: data.details,
    },
  });
  res.status(201).json({ ok: true });
});

// GET /api/v1/auth/me  (token kerak)
authRouter.get("/me", requireAuth, async (_req, res) => {
  const admin = await prisma.admin.findUnique({
    where: { id: res.locals.adminId },
    select: { id: true, login: true, role: true, loginCount: true, lastLoginAt: true },
  });
  if (!admin) {
    res.status(401).json({ error: "Admin topilmadi" });
    return;
  }
  res.json(admin);
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, "Yangi parol kamida 8 belgidan iborat bo'lsin").max(100),
});

// POST /api/v1/auth/password  (token kerak)
authRouter.post("/password", requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = passwordSchema.parse(req.body);
  const admin = await prisma.admin.findUnique({ where: { id: res.locals.adminId } });

  if (!admin || !(await bcrypt.compare(currentPassword, admin.passwordHash))) {
    // 401 emas: frontend 401 da avtomatik chiqarib yuboradi
    res.status(400).json({ error: "Joriy parol noto'g'ri" });
    return;
  }

  await prisma.admin.update({
    where: { id: admin.id },
    data: { passwordHash: await bcrypt.hash(newPassword, 10) },
  });
  res.json({ ok: true });
});

const idSchema = z.coerce.number().int().positive();

const createUserSchema = z.object({
  login: z
    .string()
    .trim()
    .min(3, "Login kamida 3 belgi bo'lsin")
    .max(50)
    .regex(/^[a-zA-Z0-9._-]+$/, "Login faqat harf, raqam va . _ - dan iborat bo'lsin"),
  password: z.string().min(8, "Parol kamida 8 belgi bo'lsin").max(100),
});

const resetPasswordSchema = z.object({
  newPassword: z.string().min(8, "Yangi parol kamida 8 belgi bo'lsin").max(100),
});

const TZ_MS = 5 * 3_600_000;
const tashkentDay = (d: Date) => new Date(d.getTime() + TZ_MS).toISOString().slice(0, 10);

// GET /api/v1/auth/users  (faqat superadmin: barcha foydalanuvchilar, kirishlar va muammolar)
authRouter.get("/users", requireAuth, requireSuperAdmin, async (_req, res) => {
  const [users, errors] = await Promise.all([
    prisma.admin.findMany({
      orderBy: [{ role: "asc" }, { id: "asc" }],
      select: {
        id: true,
        login: true,
        role: true,
        isActive: true,
        loginCount: true,
        lastLoginAt: true,
        lastSeenAt: true,
        createdAt: true,
        studioName: true,
        telegramBotUsername: true,
        _count: { select: { errorLogs: { where: { resolved: false } } } },
      },
    }),
    prisma.userErrorLog.findMany({
      orderBy: [{ resolved: "asc" }, { createdAt: "desc" }],
      take: 60,
    }),
  ]);

  const today = tashkentDay(new Date());
  const admins = users.filter((u) => u.role === "ADMIN");
  const summary = {
    totalUsers: users.length,
    totalAdmins: admins.length,
    activeAdmins: admins.filter((u) => u.isActive).length,
    blockedAdmins: admins.filter((u) => !u.isActive).length,
    loggedInUsers: users.filter((u) => u.loginCount > 0).length,
    loggedInAdmins: admins.filter((u) => u.loginCount > 0).length,
    activeToday: users.filter((u) => u.lastLoginAt && tashkentDay(u.lastLoginAt) === today).length,
    totalLogins: users.reduce((s, u) => s + u.loginCount, 0),
    unresolvedErrors: errors.filter((e) => !e.resolved).length,
  };

  res.json({
    summary,
    users: users.map(({ _count, ...u }) => ({ ...u, errorCount: _count.errorLogs })),
    errors,
  });
});

// POST /api/v1/auth/users  (faqat superadmin: yangi admin qo'shish)
authRouter.post("/users", requireAuth, requireSuperAdmin, async (req, res) => {
  const { login, password } = createUserSchema.parse(req.body);
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.admin.create({
      data: { login, passwordHash, role: "ADMIN", isActive: true },
      select: {
        id: true,
        login: true,
        role: true,
        isActive: true,
        loginCount: true,
        lastLoginAt: true,
        lastSeenAt: true,
        createdAt: true,
      },
    });
    await seedAdminDefaults(tx, created.id);
    return created;
  });
  res.status(201).json({ ...user, errorCount: 0 });
});

// PATCH /api/v1/auth/users/:id/status  (faqat superadmin: bloklash / faollashtirish)
authRouter.patch("/users/:id/status", requireAuth, requireSuperAdmin, async (req, res) => {
  const id = idSchema.parse(req.params.id);
  if (id === res.locals.adminId) {
    res.status(400).json({ error: "O'zingizning hisobingizni bloklay olmaysiz" });
    return;
  }
  const { isActive } = z.object({ isActive: z.boolean() }).parse(req.body);
  await prisma.admin.update({ where: { id }, data: { isActive } });
  res.json({ ok: true });
});

// PATCH /api/v1/auth/users/:id/password  (faqat superadmin: parolni yangilash)
authRouter.patch("/users/:id/password", requireAuth, requireSuperAdmin, async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const { newPassword } = resetPasswordSchema.parse(req.body);
  await prisma.admin.update({
    where: { id },
    data: { passwordHash: await bcrypt.hash(newPassword, 10) },
  });
  res.json({ ok: true });
});

// DELETE /api/v1/auth/users/:id  (faqat superadmin: adminni o'chirish)
authRouter.delete("/users/:id", requireAuth, requireSuperAdmin, async (req, res) => {
  const id = idSchema.parse(req.params.id);
  if (id === res.locals.adminId) {
    res.status(400).json({ error: "O'zingizning hisobingizni o'chira olmaysiz" });
    return;
  }
  await prisma.admin.delete({ where: { id } });
  res.json({ ok: true });
});

// PATCH /api/v1/auth/errors/:id/resolve  (faqat superadmin: xatoni hal qilingan deb belgilash)
authRouter.patch("/errors/:id/resolve", requireAuth, requireSuperAdmin, async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const { resolved } = z.object({ resolved: z.boolean() }).parse(req.body);
  await prisma.userErrorLog.update({ where: { id }, data: { resolved } });
  res.json({ ok: true });
});

// DELETE /api/v1/auth/errors  (faqat superadmin: hal qilingan xatolarni tozalash)
authRouter.delete("/errors", requireAuth, requireSuperAdmin, async (_req, res) => {
  await prisma.userErrorLog.deleteMany({ where: { resolved: true } });
  res.json({ ok: true });
});
