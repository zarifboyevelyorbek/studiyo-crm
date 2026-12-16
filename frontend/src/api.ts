const TOKEN_KEY = "crm_token";
const SERVER_KEY = "crm_server_url";

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export const getServerUrl = () => localStorage.getItem(SERVER_KEY) ?? "";

export function setServerUrl(url: string) {
  const clean = url.trim().replace(/\/+$/, "");
  if (clean) localStorage.setItem(SERVER_KEY, clean);
  else localStorage.removeItem(SERVER_KEY);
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
  return "Serverga ulanib bo'lmadi";
}
