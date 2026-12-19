import { Router } from "express";
import { z } from "zod";
import { HttpError } from "../lib/httpError";
import { prisma } from "../lib/prisma";

export const servicesRouter = Router();

const idSchema = z.coerce.number().int().positive();

const serviceSchema = z.object({
  name: z.string().trim().min(1),
  pricingType: z.enum(["HOURLY", "FIXED"]),
  price: z.number().int().min(0),
  isActive: z.boolean().optional(),
});

servicesRouter.get("/", async (_req, res) => {
  const adminId = res.locals.adminId as number;
  const services = await prisma.service.findMany({
    where: { adminId },
    orderBy: { name: "asc" },
  });
  res.json(services);
});

servicesRouter.post("/", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const data = serviceSchema.parse(req.body);
  const service = await prisma.service.create({ data: { ...data, adminId } });
  res.status(201).json(service);
});

servicesRouter.patch("/:id", async (req, res) => {
  const adminId = res.locals.adminId as number;
  const id = idSchema.parse(req.params.id);
  const data = serviceSchema.partial().parse(req.body);
  const existing = await prisma.service.findFirst({ where: { id, adminId }, select: { id: true } });
  if (!existing) throw new HttpError(404, "Xizmat topilmadi");
  const service = await prisma.service.update({ where: { id }, data });
  res.json(service);
});
