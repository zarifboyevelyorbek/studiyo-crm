import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16, "JWT_SECRET kamida 16 belgi bo'lsin"),
  PORT: z.coerce.number().default(3000),
  ADMIN_LOGIN: z.string().min(3).default("admin"),
  ADMIN_PASSWORD: z.string().min(8).optional(),
});

export const env = schema.parse(process.env);
