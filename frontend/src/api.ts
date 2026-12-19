const TOKEN_KEY = "crm_token";
const SERVER_KEY = "crm_server_url";
export const DEFAULT_APK_SERVER = "https://studio-crm-37hd.onrender.com";

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function isApk(): boolean {
  const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap?.isNativePlatform?.()) return true;
  return window.location.hostname === "localhost" && window.location.port === "";
}

export const getServerUrl = () => {
  const saved = localStorage.getItem(SERVER_KEY);
  if (saved) return saved;
  return isApk() ? DEFAULT_APK_SERVER : "";
};

export function normalizeServerUrl(url: string): string {
  let clean = url.trim().replace(/\/+$/, "");
  if (!clean) return "";
  if (!/^https?:\/\//i.test(clean)) {
    const isLocalOrIp =
      /^(localhost|\d{1,3}(\.\d{1,3}){3})(:\d+)?$/i.test(clean) || /:\d+$/.test(clean);
    clean = `${isLocalOrIp ? "http" : "https"}://${clean}`;
  }
  return clean;
}

export function setServerUrl(url: string): string {
  const clean = normalizeServerUrl(url);
  if (clean) localStorage.setItem(SERVER_KEY, clean);
  else localStorage.removeItem(SERVER_KEY);
  return clean;
}

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

interface Options {
  method?: string;
  body?: unknown;
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const token = getToken();
  const base = getServerUrl();
  const res = await fetch(`${base}/api/v1${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    if (res.status === 401) {
      setToken(null);
      window.dispatchEvent(new Event("auth:logout"));
    }
    throw new ApiError(
      res.status,
      data?.error ?? "Xatolik yuz berdi",
      data?.details ?? data?.issues,
    );
  }
  return data as T;
}

// Ilovadagi kutilmagan xatolarni Superadminga yuborish
export function reportClientError(payload: {
  path?: string;
  method?: string;
  status?: number;
  message: string;
  details?: string;
}) {
  const token = getToken();
  if (!token) return;
  const base = getServerUrl();
  void fetch(`${base}/api/v1/auth/error-report`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  }).catch(() => {});
}

// Foydalanuvchiga ko'rsatiladigan xato matni
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (Array.isArray(err.details)) {
      const parts = err.details
        .map((i: { path?: (string | number)[]; message?: string }) =>
          i.path && i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message,
        )
        .filter(Boolean);
      if (parts.length) return `${err.message} (${parts.join("; ")})`;
    }
    return err.message;
  }
  if (isApk() && !getServerUrl()) {
    return "APK uchun pastdagi 'Server manzilini sozlash' ga server manzilini kiriting";
  }
  return "Serverga ulanib bo'lmadi. Server ishlayotganini va manzil to'g'riligini tekshiring.";
}
