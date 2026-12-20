const RELEASE_BASE = "https://github.com/zarifboyevelyorbek/studiyo-crm/releases/latest/download";

export const APP_DOWNLOADS = [
  {
    id: "windows",
    title: "Windows",
    subtitle: "Windows 10 / 11 (.exe)",
    href: `${RELEASE_BASE}/Studiya-CRM-Setup.exe`,
    badge: "PC",
  },
  {
    id: "macos",
    title: "macOS",
    subtitle: "Mac uchun (.dmg)",
    href: `${RELEASE_BASE}/Studiya-CRM.dmg`,
    badge: "Mac",
  },
  {
    id: "android",
    title: "Android",
    subtitle: "Telefon uchun (.apk)",
    href: `${RELEASE_BASE}/studiya-crm.apk`,
    badge: "APK",
  },
] as const;

function detectPlatform(): "windows" | "macos" | "android" | null {
  if (typeof navigator === "undefined") return null;
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("android")) return "android";
  if (ua.includes("mac os") || ua.includes("macintosh")) return "macos";
  if (ua.includes("windows")) return "windows";
  return null;
}

function isRunningInNativeApp(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return ua.includes("Electron") || Boolean((window as unknown as { Capacitor?: unknown }).Capacitor);
}

export default function AppDownloadsCard({ compact = false }: { compact?: boolean }) {
  const platform = detectPlatform();
  const inApp = isRunningInNativeApp();

  if (compact && inApp) {
    return (
      <div className="flex items-center justify-between rounded-xl border border-line bg-white/5 px-3 py-2 text-xs text-ink-soft">
        <span>Rasmiy ilova orqali ulandingiz</span>
        <span className="font-medium text-ok-ink">Faol ✓</span>
      </div>
    );
  }

  return (
    <div className={compact ? "space-y-2" : "glass mb-5 rounded-2xl px-5 py-4 space-y-4"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3
            className={
              compact
                ? "text-xs font-semibold uppercase tracking-wider text-ink-soft"
                : "font-display text-lg font-semibold tracking-tight"
            }
          >
            Ilovalarni yuklab olish
          </h3>
          {!compact && (
            <p className="mt-0.5 text-sm text-ink-soft">
              Noutbuk (Windows / macOS) va Android telefon uchun rasmiy ilovalar
            </p>
          )}
        </div>
        <a
          href="https://github.com/zarifboyevelyorbek/studiyo-crm/releases/latest"
          target="_blank"
          rel="noreferrer"
          className="text-xs font-medium text-accent hover:underline"
        >
          Barcha versiyalar →
        </a>
      </div>

      <div className={compact ? "grid grid-cols-3 gap-2" : "grid grid-cols-1 gap-3 sm:grid-cols-3"}>
        {APP_DOWNLOADS.map((item) => {
          const isCurrent = platform === item.id;
          return (
            <a
              key={item.id}
              href={item.href}
              target="_blank"
              rel="noreferrer"
              className={
                compact
                  ? `flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center transition hover:bg-white/10 ${
                      isCurrent
                        ? "border-accent/60 bg-accent/10"
                        : "border-line bg-white/5 hover:border-accent/60"
                    }`
                  : `flex items-center justify-between rounded-xl border px-4 py-3 transition hover:bg-white/10 ${
                      isCurrent
                        ? "border-accent/60 bg-accent/10"
                        : "border-line bg-white/5 hover:border-accent/60"
                    }`
              }
            >
              <div className={compact ? "text-center" : ""}>
                <div className="text-sm font-medium text-ink">
                  {item.title}
                  {!compact && isCurrent && (
                    <span className="ml-2 text-[11px] font-normal text-accent">• Tavsiya</span>
                  )}
                </div>
                {!compact && <div className="text-xs text-ink-soft">{item.subtitle}</div>}
              </div>
              <span className="mt-1 rounded-md bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent sm:mt-0">
                {item.badge}
              </span>
            </a>
          );
        })}
      </div>
    </div>
  );
}
