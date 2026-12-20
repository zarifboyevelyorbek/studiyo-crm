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
];

export default function AppDownloadsCard({ compact = false }: { compact?: boolean }) {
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
            <p className="text-sm text-ink-soft mt-0.5">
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

      <div className={compact ? "grid grid-cols-3 gap-2" : "grid grid-cols-1 sm:grid-cols-3 gap-3"}>
        {APP_DOWNLOADS.map((item) => (
          <a
            key={item.id}
            href={item.href}
            target="_blank"
            rel="noreferrer"
            className={
              compact
                ? "flex flex-col items-center justify-center rounded-xl border border-line bg-white/5 px-2 py-2.5 text-center transition hover:border-accent/60 hover:bg-white/10"
                : "flex items-center justify-between rounded-xl border border-line bg-white/5 px-4 py-3 transition hover:border-accent/60 hover:bg-white/10"
            }
          >
            <div className={compact ? "text-center" : ""}>
              <div className="text-sm font-medium text-ink">{item.title}</div>
              {!compact && <div className="text-xs text-ink-soft">{item.subtitle}</div>}
            </div>
            <span className="mt-1 sm:mt-0 rounded-md bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent">
              {item.badge}
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}
