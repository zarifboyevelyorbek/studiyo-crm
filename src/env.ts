import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16, "JWT_SECRET kamida 16 belgi bo'lsin"),
  PORT: z.coerce.number().default(3000),
  ADMIN_LOGIN: z.string().min(3).default("admin"),
  ADMIN_PASSWORD: z.string().min(8).optional(),

  // SMS: "console" = faqat server oynasiga yozadi, "eskiz" = haqiqiy yuboradi
  SMS_PROVIDER: z.enum(["console", "eskiz"]).default("console"),
  ESKIZ_EMAIL: z.string().optional(),
  ESKIZ_PASSWORD: z.string().optional(),
  ESKIZ_FROM: z.string().default("4546"),
});

export const env = schema.parse(process.env);
