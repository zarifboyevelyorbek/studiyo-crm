import bcrypt from "bcryptjs";
import { Router } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../env";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/auth";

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

  const token = jwt.sign({ sub: String(admin.id) }, env.JWT_SECRET, {
    expiresIn: "7d",
  });
  res.json({ token, admin: { id: admin.id, login: admin.login } });
});

// GET /api/v1/auth/me  (token kerak)
authRouter.get("/me", requireAuth, async (_req, res) => {
  const admin = await prisma.admin.findUnique({
    where: { id: res.locals.adminId },
    select: { id: true, login: true },
  });
  if (!admin) {
    res.status(401).json({ error: "Admin topilmadi" });
    return;
  }
  res.json(admin);
});
