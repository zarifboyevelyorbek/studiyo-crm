import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16, "JWT_SECRET kamida 16 belgi bo'lsin"),
  PORT: z.coerce.number().default(3000),
  ADMIN_LOGIN: z.string().min(3).default("admin"),
  ADMIN_PASSWORD: z.string().min(8).optional(),

  // SMS: "console" = faqat server oynasiga yozadi, "eskiz" = Eskiz.uz, "gateway" = Android telefon SIM kartasi orqali
  SMS_PROVIDER: z.enum(["console", "eskiz", "gateway"]).default("console"),
  ESKIZ_EMAIL: z.string().optional(),
  ESKIZ_PASSWORD: z.string().optional(),
  ESKIZ_FROM: z.string().default("4546"),

  // Android SMS Gateway (masalan, sms-gate.app)
  SMS_GATEWAY_URL: z.string().optional(),
  SMS_GATEWAY_USER: z.string().optional(),
  SMS_GATEWAY_PASSWORD: z.string().optional(),
});

export const env = schema.parse(process.env);
