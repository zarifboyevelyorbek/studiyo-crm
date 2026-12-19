import { env } from "../env";

export interface SmsProvider {
  send(phone: string, text: string): Promise<void>;
}

// Sinov rejimi: xabar faqat server oynasiga yoziladi
const consoleProvider: SmsProvider = {
  async send(phone, text) {
    console.log(`[SMS -> ${phone}] ${text}`);
  },
};

const ESKIZ = "https://notify.eskiz.uz/api";
let token: string | null = null;

async function readJson(res: Response): Promise<Record<string, unknown> | null> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function eskizLogin(): Promise<string> {
  const email = env.ESKIZ_EMAIL?.trim();
  const password = env.ESKIZ_PASSWORD?.trim();
  if (!email || !password) {
    throw new Error("Eskiz sozlanmagan: .env ichida ESKIZ_EMAIL va ESKIZ_PASSWORD kerak");
  }
  const form = new FormData();
  form.append("email", email);
  form.append("password", password);

  const res = await fetch(`${ESKIZ}/auth/login`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(15_000),
  });
  const body = await readJson(res);
  const data = body?.data as { token?: string } | undefined;
  if (!res.ok || !data?.token) {
    throw new Error(`Eskiz login xatosi (${res.status}): ${String(body?.message ?? "noma'lum xato")}`);
  }
  token = data.token;
  return data.token;
}

async function eskizSend(phone: string, text: string, retry = true): Promise<void> {
  const auth = token ?? (await eskizLogin());

  const form = new FormData();
  form.append("mobile_phone", phone.replace(/\D/g, "")); // 998901234567
  form.append("message", text);
  form.append("from", env.ESKIZ_FROM?.trim() || "4546");

  const res = await fetch(`${ESKIZ}/message/sms/send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${auth}` },
    body: form,
    signal: AbortSignal.timeout(15_000),
  });

  // Token eskirgan bo'lsa, qaytadan kirib, bir marta urinib ko'ramiz
  if (res.status === 401 && retry) {
    token = null;
    return eskizSend(phone, text, false);
  }

  const body = await readJson(res);
  if (!res.ok || body?.status === "error") {
    throw new Error(`Eskiz xatosi (${res.status}): ${JSON.stringify(body?.message ?? body)}`);
  }
}

const eskizProvider: SmsProvider = {
  send: (phone, text) => eskizSend(phone, text),
};

async function gatewaySend(phone: string, text: string): Promise<void> {
  const url = env.SMS_GATEWAY_URL?.trim();
  const user = env.SMS_GATEWAY_USER?.trim();
  const pass = env.SMS_GATEWAY_PASSWORD?.trim();
  if (!url) {
    throw new Error("SMS Gateway sozlanmagan: SMS_GATEWAY_URL kerak");
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (user && pass) {
    headers.Authorization = `Basic ${Buffer.from(`${user}:${pass}`).toString("base64")}`;
  }

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      textMessage: { text },
      phoneNumbers: [phone],
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`SMS Gateway xatosi (${res.status}): ${body.slice(0, 200)}`);
  }
}

const gatewayProvider: SmsProvider = {
  send: (phone, text) => gatewaySend(phone, text),
};

export function activeSmsProviderName(): "console" | "eskiz" | "gateway" {
  if (env.SMS_PROVIDER === "gateway" || env.SMS_GATEWAY_URL?.trim()) return "gateway";
  if (env.SMS_PROVIDER === "eskiz" || Boolean(env.ESKIZ_EMAIL?.trim() && env.ESKIZ_PASSWORD?.trim())) {
    return "eskiz";
  }
  return "console";
}

export function isEskizActive(): boolean {
  return activeSmsProviderName() === "eskiz";
}

export function getSmsProvider(): SmsProvider {
  const mode = activeSmsProviderName();
  if (mode === "gateway") return gatewayProvider;
  if (mode === "eskiz") return eskizProvider;
  return consoleProvider;
}
