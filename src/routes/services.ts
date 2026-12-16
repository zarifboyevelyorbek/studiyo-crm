import { Router } from "express";
import { z } from "zod";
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
  const services = await prisma.service.findMany({ orderBy: { name: "asc" } });
  res.json(services);
});

servicesRouter.post("/", async (req, res) => {
  const data = serviceSchema.parse(req.body);
  const service = await prisma.service.create({ data });
  res.status(201).json(service);
});

servicesRouter.patch("/:id", async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const data = serviceSchema.partial().parse(req.body);
  const service = await prisma.service.update({ where: { id }, data });
  res.json(service);
});
