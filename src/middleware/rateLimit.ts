import type { NextFunction, Request, Response } from "express";

const WINDOW_MS = 10 * 60_000;
const MAX_FAILS = 10;
const hits = new Map<string, { count: number; resetAt: number }>();

// Login'ga ketma-ket noto'g'ri urinishlarni IP bo'yicha cheklaydi
export function loginLimiter(req: Request, res: Response, next: NextFunction) {
  if (req.method !== "POST") {
    next();
    return;
  }

  const key = req.ip ?? "unknown";
  const now = Date.now();
  const rec = hits.get(key);
  if (rec && rec.resetAt > now && rec.count >= MAX_FAILS) {
    res
      .status(429)
      .json({ error: "Juda ko'p urinish. Bir necha daqiqadan keyin qayta urinib ko'ring." });
    return;
  }

  res.on("finish", () => {
    const t = Date.now();
    const cur = hits.get(key);
    if (res.statusCode === 401) {
      if (!cur || cur.resetAt <= t) hits.set(key, { count: 1, resetAt: t + WINDOW_MS });
      else cur.count += 1;
    } else if (res.statusCode < 400) {
      hits.delete(key);
    }
  });

  next();
}
