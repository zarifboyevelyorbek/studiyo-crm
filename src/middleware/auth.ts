import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../env";
import { prisma } from "../lib/prisma";

// Token to'g'ri bo'lsa, admin id va roli res.locals ichiga yoziladi.
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({ error: "Token yo'q" });
    return;
  }

  try {
    const payload = jwt.verify(header.slice(7), env.JWT_SECRET) as unknown as {
      sub: string;
    };
    const adminId = Number(payload.sub);
    if (!Number.isInteger(adminId) || adminId <= 0) {
      res.status(401).json({ error: "Token yaroqsiz yoki muddati tugagan" });
      return;
    }

    const admin = await prisma.admin.findUnique({
      where: { id: adminId },
      select: { id: true, login: true, role: true, isActive: true, lastSeenAt: true },
    });
    if (!admin) {
      res.status(401).json({ error: "Hisob topilmadi" });
      return;
    }
    if (!admin.isActive) {
      res.status(401).json({ error: "Hisobingiz bloklangan. Superadminga murojaat qiling." });
      return;
    }

    res.locals.adminId = admin.id;
    res.locals.adminLogin = admin.login;
    res.locals.adminRole = admin.role;

    const now = new Date();
    if (!admin.lastSeenAt || now.getTime() - admin.lastSeenAt.getTime() > 60_000) {
      void prisma.admin
        .update({ where: { id: admin.id }, data: { lastSeenAt: now } })
        .catch(() => {});
    }

    next();
  } catch {
    res.status(401).json({ error: "Token yaroqsiz yoki muddati tugagan" });
  }
}

export function requireSuperAdmin(_req: Request, res: Response, next: NextFunction) {
  if (res.locals.adminRole !== "SUPERADMIN") {
    res.status(403).json({ error: "Faqat superadmin uchun ruxsat berilgan" });
    return;
  }
  next();
}
