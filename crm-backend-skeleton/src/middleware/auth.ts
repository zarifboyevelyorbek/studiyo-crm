import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../env";

// Token to'g'ri bo'lsa, admin id'si res.locals.adminId ichiga yoziladi.
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({ error: "Token yo'q" });
    return;
  }

  try {
    const payload = jwt.verify(header.slice(7), env.JWT_SECRET) as unknown as {
      sub: string;
    };
    res.locals.adminId = Number(payload.sub);
    next();
  } catch {
    res.status(401).json({ error: "Token yaroqsiz yoki muddati tugagan" });
  }
}
