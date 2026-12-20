import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "../api";
import { useAuth } from "../auth";
import { LogoMark, LogoutIcon } from "../components/icons";
import Modal from "../components/Modal";
import { formatDateFull, formatDateTime } from "../time";
import type { TelegramSettings, UsersOverview } from "../types";

export default function SuperAdmin() {
  const { user, logout } = useAuth();
  const [data, setData] = useState<UsersOverview | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [newUser, setNewUser] = useState({ login: "", password: "" });
  const [pw, setPw] = useState({ current: "", next: "", again: "" });

  const [botTarget, setBotTarget] = useState<{ id: number; login: string } | null>(null);
  const [tgInfo, setTgInfo] = useState<TelegramSettings | null>(null);
  const [tgForm, setTgForm] = useState({
    studioName: "",
    studioPhone: "",
    studioAddress: "",
    studioHours: "",
    studioLat: "",
    studioLng: "",
    studioAbout: "",
    telegramBotToken: "",
  });
  const [tgBusy, setTgBusy] = useState(false);
  const [tgNotice, setTgNotice] = useState<{ ok: boolean; text: string } | null>(null);

  async function openBotModal(target: { id: number; login: string }) {
    setBotTarget(target);
    setTgInfo(null);
    setTgNotice(null);
    setTgBusy(true);
    try {
      const info = await api<TelegramSettings>(`/telegram/admin/${target.id}`);
      setTgInfo(info);
      setTgForm({
        studioName: info.studioName || "",
        studioPhone: info.studioPhone || "",
        studioAddress: info.studioAddress || "",
        studioHours: info.studioHours || "",
        studioLat: info.studioLat !== null ? String(info.studioLat) : "",
        studioLng: info.studioLng !== null ? String(info.studioLng) : "",
        studioAbout: info.studioAbout || "",
        telegramBotToken: "",
      });
    } catch (err) {
      setTgNotice({ ok: false, text: errorMessage(err) });
    } finally {
      setTgBusy(false);
    }
  }

  const load = useCallback(async () => {
    try {
      setData(await api<UsersOverview>("/auth/users"));
    } catch (err) {
      setNotice({ ok: false, text: errorMessage(err) });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const fail = (text: string) => setNotice({ ok: false, text });

  async function run(action: () => Promise<void>, okText: string) {
    setNotice(null);
    try {
      await action();
      setNotice({ ok: true, text: okText });
      await load();
    } catch (err) {
      setNotice({ ok: false, text: errorMessage(err) });
    }
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-3 z-30 mx-auto mt-3 max-w-4xl px-3">
        <div className="glass flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <LogoMark className="size-8" />
            <div>
              <div className="font-display text-lg font-bold leading-none tracking-tight">
                Studiya
              </div>
              <div className="mt-0.5 text-xs font-semibold text-accent">Superadmin nazorati</div>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <button onClick={() => void load()} className="btn btn-quiet h-9 px-3 text-sm">
              Yangilash
            </button>
            <span className="hidden text-sm text-ink-soft sm:inline">{user?.login}</span>
            <button onClick={logout} className="btn btn-quiet h-9 px-3 text-sm">
              <LogoutIcon className="size-4 sm:hidden" />
              <span className="hidden sm:inline">Chiqish</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pb-16 pt-6">
        <div className="mb-5">
          <p className="text-sm text-ink-soft">
            Ro'yxatdan o'tgan barcha foydalanuvchilar, kirishlar va muammolar nazorati
          </p>
          <h1 className="font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
            Foydalanuvchilar nazorati
          </h1>
        </div>

        {notice && (
          <div
            className={`mb-4 rounded-xl p-3 text-sm ${
              notice.ok ? "bg-ok-wash text-ok-ink" : "bg-miss-wash text-miss-ink"
            }`}
          >
            {notice.text}
          </div>
        )}

        {data && (
          <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="glass rounded-2xl p-4">
              <div className="text-xs text-ink-soft">Foydalanuvchilar</div>
              <div className="mt-1 font-display text-3xl font-bold">
                {data.summary.totalAdmins}
              </div>
              <div className="mt-0.5 text-xs text-ink-soft">
                Faol: {data.summary.activeAdmins}
                {data.summary.blockedAdmins > 0 ? `, blok: ${data.summary.blockedAdmins}` : ""}
              </div>
            </div>
            <div className="glass rounded-2xl p-4">
              <div className="text-xs text-ink-soft">Bugun kirganlar</div>
              <div className="mt-1 font-display text-3xl font-bold text-accent">
                {data.summary.activeToday}
              </div>
              <div className="mt-0.5 text-xs text-ink-soft">
                Jami kirish: {data.summary.totalLogins}
              </div>
            </div>
            <div className="glass rounded-2xl p-4">
              <div className="text-xs text-ink-soft">Tizimga kirgan admin</div>
              <div className="mt-1 font-display text-3xl font-bold text-ok-ink">
                {data.summary.loggedInAdmins}
                <span className="text-base font-normal text-ink-soft">
                  {" "}
                  / {data.summary.totalAdmins}
                </span>
              </div>
            </div>
            <div className="glass rounded-2xl p-4">
              <div className="text-xs text-ink-soft">Ochiq muammolar</div>
              <div
                className={`mt-1 font-display text-3xl font-bold ${
                  data.summary.unresolvedErrors > 0 ? "text-rec" : "text-ok-ink"
                }`}
              >
                {data.summary.unresolvedErrors}
              </div>
              <div className="mt-0.5 text-xs text-ink-soft">Xatoliklar jurnali</div>
            </div>
          </div>
        )}

        <section className="glass mb-5 rounded-2xl px-5 py-4">
          <h2 className="font-display text-lg font-semibold tracking-tight">
            Yangi foydalanuvchi (admin) qo'shish
          </h2>
          <p className="mb-3 text-sm text-ink-soft">
            Yangi foydalanuvchiga login va parol bering — yoki foydalanuvchi kirish oynasidan o'zi
            ro'yxatdan o'tishi ham mumkin.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={newUser.login}
              onChange={(e) => setNewUser({ ...newUser, login: e.target.value })}
              placeholder="Login (masalan: ali)"
              autoCapitalize="none"
              autoCorrect="off"
              className="field min-w-40 flex-1"
            />
            <input
              type="password"
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              placeholder="Parol (kamida 8 belgi)"
              className="field w-full sm:w-52"
            />
            <button
              className="btn btn-primary h-10 w-full sm:w-auto"
              onClick={() => {
                const loginTrim = newUser.login.trim();
                if (loginTrim.length < 3) return fail("Login kamida 3 belgidan iborat bo'lsin");
                if (newUser.password.length < 8) {
                  return fail("Parol kamida 8 belgidan iborat bo'lsin");
                }
                void run(async () => {
                  await api("/auth/users", {
                    method: "POST",
                    body: { login: loginTrim, password: newUser.password },
                  });
                  setNewUser({ login: "", password: "" });
                }, "Yangi foydalanuvchi qo'shildi");
              }}
            >
              Qo'shish
            </button>
          </div>
        </section>

        <section className="glass mb-5 rounded-2xl px-5 py-4">
          <h2 className="mb-2 font-display text-lg font-semibold tracking-tight">
            Barcha foydalanuvchilar
          </h2>
          {!data ? (
            <p className="py-4 text-sm text-ink-soft">Yuklanmoqda...</p>
          ) : (
            <ul className="divide-y divide-line">
              {data.users.map((u) => (
                <li
                  key={u.id}
                  className={`flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between ${
                    !u.isActive ? "opacity-70" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-medium">
                      <span className="truncate">
                        {u.studioName ? `${u.studioName} (${u.login})` : u.login}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          u.role === "SUPERADMIN"
                            ? "bg-accent/15 text-accent"
                            : "bg-console text-ink-soft"
                        }`}
                      >
                        {u.role === "SUPERADMIN" ? "Superadmin" : "Admin"}
                      </span>
                      {!u.isActive && (
                        <span className="rounded-full bg-miss-wash px-2 py-0.5 text-xs font-medium text-miss-ink">
                          Bloklangan
                        </span>
                      )}
                      {u.errorCount > 0 && (
                        <span className="rounded-full bg-miss-wash px-2 py-0.5 text-xs font-medium text-rec">
                          {u.errorCount} ta xato
                        </span>
                      )}
                      {u.telegramBotUsername ? (
                        <span className="rounded-full bg-accent/15 px-2 py-0.5 text-xs font-medium text-accent">
                          @{u.telegramBotUsername}
                        </span>
                      ) : (
                        <span className="rounded-full bg-white/5 px-2 py-0.5 text-xs text-ink-soft">
                          Bot ulanmagan
                        </span>
                      )}
                      {u.id === user?.id && (
                        <span className="rounded-full bg-ok-wash px-2 py-0.5 text-xs font-medium text-ok-ink">
                          siz
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs leading-relaxed text-ink-soft">
                      {u.loginCount > 0
                        ? `${u.loginCount} marta kirgan · oxirgi kirish: ${formatDateTime(u.lastLoginAt as string)}`
                        : "Hali tizimga kirmagan"}
                      {u.lastSeenAt && ` · faollik: ${formatDateTime(u.lastSeenAt)}`}
                      {" · "}qo'shilgan: {formatDateFull(u.createdAt)}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
                    <button
                      className="btn btn-quiet h-9 px-3 text-xs sm:text-sm"
                      onClick={() => void openBotModal({ id: u.id, login: u.login })}
                    >
                      Telegram Bot
                    </button>
                    {u.id !== user?.id && (
                      <button
                        className={`btn h-9 px-3 text-xs sm:text-sm ${
                          u.isActive ? "btn-quiet" : "btn-primary"
                        }`}
                        onClick={() => {
                          const next = !u.isActive;
                          void run(async () => {
                            await api(`/auth/users/${u.id}/status`, {
                              method: "PATCH",
                              body: { isActive: next },
                            });
                          }, next ? `${u.login} faollashtirildi` : `${u.login} bloklandi`);
                        }}
                      >
                        {u.isActive ? "Bloklash" : "Faollashtirish"}
                      </button>
                    )}
                    <button
                      className="btn btn-quiet h-9 px-3 text-xs sm:text-sm"
                      onClick={() => {
                        const next = window.prompt(
                          `${u.login} uchun yangi parol (kamida 8 belgi):`,
                        );
                        if (next === null) return;
                        if (next.length < 8) {
                          return fail("Parol kamida 8 belgidan iborat bo'lsin");
                        }
                        void run(async () => {
                          await api(`/auth/users/${u.id}/password`, {
                            method: "PATCH",
                            body: { newPassword: next },
                          });
                        }, `${u.login} paroli yangilandi`);
                      }}
                    >
                      Parolni yangilash
                    </button>
                    {u.id !== user?.id && (
                      <button
                        className="btn btn-danger col-span-2 h-9 px-3 text-xs sm:col-span-1 sm:text-sm"
                        onClick={() => {
                          if (!window.confirm(`${u.login} hisobini o'chirasizmi?`)) return;
                          void run(async () => {
                            await api(`/auth/users/${u.id}`, { method: "DELETE" });
                          }, `${u.login} o'chirildi`);
                        }}
                      >
                        O'chirish
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Foydalanuvchilarda chiqqan muammolar */}
        <section className="glass mb-5 rounded-2xl px-5 py-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold tracking-tight">
                Foydalanuvchilardagi muammolar va xatolar
              </h2>
              <p className="text-xs text-ink-soft">
                Foydalanuvchilar ishlash jarayonida yuzaga kelgan server va ilova xatolari shu
                yerda ko'rinadi.
              </p>
            </div>
            {data && data.errors.some((e) => e.resolved) && (
              <button
                className="btn btn-quiet h-9 px-3 text-xs"
                onClick={() => {
                  void run(async () => {
                    await api("/auth/errors", { method: "DELETE" });
                  }, "Hal qilingan xatolar tozalandi");
                }}
              >
                Hal qilinganlarni tozalash
              </button>
            )}
          </div>

          {!data || data.errors.length === 0 ? (
            <p className="py-4 text-sm text-ink-soft">Hozircha hech qanday xatolik qayd etilmagan.</p>
          ) : (
            <ul className="divide-y divide-line">
              {data.errors.map((err) => (
                <li
                  key={err.id}
                  className={`flex flex-wrap items-start justify-between gap-3 py-3 ${
                    err.resolved ? "opacity-60" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          err.resolved
                            ? "bg-ok-wash text-ok-ink"
                            : "bg-miss-wash text-miss-ink"
                        }`}
                      >
                        {err.resolved ? "Hal qilingan" : `Xato${err.status ? ` (${err.status})` : ""}`}
                      </span>
                      <span className="font-medium">{err.login ?? "Noma'lum foydalanuvchi"}</span>
                      <span className="text-xs text-ink-soft">{formatDateTime(err.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-ink">{err.message}</p>
                    {(err.method || err.path) && (
                      <p className="mt-0.5 text-xs text-ink-soft">
                        {err.method} {err.path}
                      </p>
                    )}
                    {err.details && (
                      <p className="mt-1 break-all rounded-lg bg-panel px-2.5 py-1.5 text-xs text-ink-soft">
                        {err.details}
                      </p>
                    )}
                  </div>
                  <button
                    className="btn btn-quiet h-8 shrink-0 px-2.5 text-xs"
                    onClick={() => {
                      void run(async () => {
                        await api(`/auth/errors/${err.id}/resolve`, {
                          method: "PATCH",
                          body: { resolved: !err.resolved },
                        });
                      }, err.resolved ? "Xato qayta ochildi" : "Hal qilindi deb belgilandi");
                    }}
                  >
                    {err.resolved ? "Qayta ochish" : "Hal qilindi"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="glass rounded-2xl px-5 py-4">
          <h2 className="mb-3 font-display text-lg font-semibold tracking-tight">
            O'z parolimni almashtirish
          </h2>
          <div className="grid gap-2 sm:grid-cols-3">
            <input
              type="password"
              value={pw.current}
              onChange={(e) => setPw({ ...pw, current: e.target.value })}
              placeholder="Joriy parol"
              autoComplete="current-password"
              className="field"
            />
            <input
              type="password"
              value={pw.next}
              onChange={(e) => setPw({ ...pw, next: e.target.value })}
              placeholder="Yangi parol (kamida 8 belgi)"
              autoComplete="new-password"
              className="field"
            />
            <input
              type="password"
              value={pw.again}
              onChange={(e) => setPw({ ...pw, again: e.target.value })}
              placeholder="Yangi parolni takrorlang"
              autoComplete="new-password"
              className="field"
            />
          </div>
          <button
            className="btn btn-primary mt-3 h-10 w-full sm:w-auto"
            onClick={() => {
              if (!pw.current || !pw.next) return fail("Joriy va yangi parolni kiriting");
              if (pw.next.length < 8) return fail("Yangi parol kamida 8 belgidan iborat bo'lsin");
              if (pw.next !== pw.again) return fail("Yangi parollar bir xil emas");
              void run(async () => {
                await api("/auth/password", {
                  method: "POST",
                  body: { currentPassword: pw.current, newPassword: pw.next },
                });
                setPw({ current: "", next: "", again: "" });
              }, "Parol almashtirildi");
            }}
          >
            Parolni saqlash
          </button>
        </section>
      </main>

      {botTarget && (
        <Modal
          title={`${botTarget.login} — Studiya va Telegram Bot`}
          onClose={() => setBotTarget(null)}
        >
          <div className="space-y-3">
            {tgInfo && (
              <div className="space-y-2 rounded-xl border border-line bg-white/5 px-3 py-2.5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-medium">Holat: </span>
                    {tgInfo.hasBot ? (
                      <span className="font-medium text-ok-ink">
                        Ulangan ({tgInfo.botUsername ? `@${tgInfo.botUsername}` : tgInfo.maskedToken})
                      </span>
                    ) : (
                      <span className="text-ink-soft">Ulanmagan</span>
                    )}
                  </div>
                  <div className="text-xs text-ink-soft">
                    Ulangan mijozlar: <b>{tgInfo.stats.linkedClients}</b> / {tgInfo.stats.totalClients}
                  </div>
                </div>
                {tgInfo.hasBot && tgInfo.botUsername && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-xs">
                    <a
                      href={`https://t.me/${tgInfo.botUsername}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent hover:underline"
                    >
                      https://t.me/{tgInfo.botUsername} ↗
                    </a>
                    <button
                      type="button"
                      className="text-ink-soft hover:text-ink underline"
                      onClick={() => {
                        void navigator.clipboard?.writeText(`https://t.me/${tgInfo.botUsername}`);
                        setTgNotice({ ok: true, text: "Bot havolasi nusxalandi" });
                      }}
                    >
                      Havolani nusxalash
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                value={tgForm.studioName}
                onChange={(e) => setTgForm({ ...tgForm, studioName: e.target.value })}
                placeholder="Studiya nomi (masalan: SoundLab Studio)"
                className="field"
              />
              <input
                value={tgForm.studioPhone}
                onChange={(e) => setTgForm({ ...tgForm, studioPhone: e.target.value })}
                placeholder="Studiya telefoni (+998901234567)"
                className="field"
              />
              <input
                value={tgForm.studioHours}
                onChange={(e) => setTgForm({ ...tgForm, studioHours: e.target.value })}
                placeholder="Ish vaqti (09:00 - 22:00)"
                className="field"
              />
              <input
                value={tgForm.studioAddress}
                onChange={(e) => setTgForm({ ...tgForm, studioAddress: e.target.value })}
                placeholder="Manzil (ko'cha, mo'ljal)"
                className="field"
              />
            </div>

            <textarea
              rows={2}
              value={tgForm.studioAbout}
              onChange={(e) => setTgForm({ ...tgForm, studioAbout: e.target.value })}
              placeholder="Studiya haqida qisqacha ma'lumot (ixtiyoriy)"
              className="field w-full py-2"
            />

            <input
              placeholder="Google/Yandex Maps havolasi yoki koordinata (41.311, 69.240) tashlang..."
              className="field w-full text-xs"
              onChange={(e) => {
                const val = e.target.value.trim();
                if (!val) return;
                // Yandex: ll=lng,lat yoki pt=lng,lat
                const yMatch = val.match(/(?:ll|pt)=(-?\d+\.\d+)[,%2C]+(-?\d+\.\d+)/);
                if (yMatch) {
                  setTgForm((f) => ({ ...f, studioLng: yMatch[1], studioLat: yMatch[2] }));
                  setTgNotice({ ok: true, text: "Yandex Maps koordinatalari ajratib olindi" });
                  return;
                }
                // Google Maps: @lat,lng yoki q=lat,lng yoki oddiy "lat, lng"
                const gMatch = val.match(/(-?\d{1,2}\.\d{3,})[,\s]+(-?\d{1,3}\.\d{3,})/);
                if (gMatch) {
                  setTgForm((f) => ({ ...f, studioLat: gMatch[1], studioLng: gMatch[2] }));
                  setTgNotice({ ok: true, text: "Koordinatalar ajratib olindi" });
                }
              }}
            />

            <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <input
                value={tgForm.studioLat}
                onChange={(e) => setTgForm({ ...tgForm, studioLat: e.target.value })}
                placeholder="Latitude (41.311081)"
                className="field"
              />
              <input
                value={tgForm.studioLng}
                onChange={(e) => setTgForm({ ...tgForm, studioLng: e.target.value })}
                placeholder="Longitude (69.240562)"
                className="field"
              />
              <button
                type="button"
                className="btn btn-quiet h-10 px-3 text-xs whitespace-nowrap"
                onClick={() => {
                  if (!navigator.geolocation) {
                    setTgNotice({ ok: false, text: "Brauzer joylashuvni qo'llab-quvvatlamaydi" });
                    return;
                  }
                  navigator.geolocation.getCurrentPosition(
                    (pos) => {
                      setTgForm((f) => ({
                        ...f,
                        studioLat: pos.coords.latitude.toFixed(6),
                        studioLng: pos.coords.longitude.toFixed(6),
                      }));
                      setTgNotice({ ok: true, text: "Joriy lokatsiya olindi. Saqlashni bosing." });
                    },
                    () => setTgNotice({ ok: false, text: "Lokatsiyaga ruxsat berilmadi" }),
                  );
                }}
              >
                📍 Joriy joylashuv
              </button>
            </div>

            <div className="rounded-xl border border-line bg-white/5 p-3">
              <label className="mb-1 block text-xs font-medium text-ink-soft">
                Telegram Bot Token (@BotFather dan)
              </label>
              <input
                type="password"
                value={tgForm.telegramBotToken}
                onChange={(e) => setTgForm({ ...tgForm, telegramBotToken: e.target.value })}
                placeholder={
                  tgInfo?.hasBot
                    ? `Saqlangan: ${tgInfo.maskedToken} (almashtirish uchun yangisini yozing)`
                    : "1234567890:AAH..."
                }
                className="field w-full"
              />
            </div>

            {tgNotice && (
              <div
                className={`rounded-xl p-3 text-sm ${
                  tgNotice.ok ? "bg-ok-wash text-ok-ink" : "bg-miss-wash text-miss-ink"
                }`}
              >
                {tgNotice.text}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={tgBusy}
                className="btn btn-primary h-10"
                onClick={() => {
                  setTgNotice(null);
                  const lat = tgForm.studioLat.trim() ? Number(tgForm.studioLat.trim()) : null;
                  const lng = tgForm.studioLng.trim() ? Number(tgForm.studioLng.trim()) : null;
                  if ((lat !== null && Number.isNaN(lat)) || (lng !== null && Number.isNaN(lng))) {
                    setTgNotice({ ok: false, text: "Lokatsiya koordinatalari noto'g'ri" });
                    return;
                  }
                  setTgBusy(true);
                  void (async () => {
                    try {
                      const res = await api<{ ok: boolean; hasBot: boolean; botUsername: string | null }>(
                        `/telegram/admin/${botTarget.id}`,
                        {
                          method: "PUT",
                          body: {
                            studioName: tgForm.studioName,
                            studioPhone: tgForm.studioPhone,
                            studioAddress: tgForm.studioAddress,
                            studioHours: tgForm.studioHours,
                            studioLat: lat,
                            studioLng: lng,
                            studioAbout: tgForm.studioAbout,
                            ...(tgForm.telegramBotToken.trim()
                              ? { telegramBotToken: tgForm.telegramBotToken.trim() }
                              : {}),
                          },
                        },
                      );
                      setTgForm((f) => ({ ...f, telegramBotToken: "" }));
                      setTgNotice({
                        ok: true,
                        text: res.hasBot
                          ? `Saqlandi va @${res.botUsername} boti ulandi!`
                          : "Studiya ma'lumotlari saqlandi",
                      });
                      await load();
                    } catch (err) {
                      setTgNotice({ ok: false, text: errorMessage(err) });
                    } finally {
                      setTgBusy(false);
                    }
                  })();
                }}
              >
                {tgBusy ? "Saqlanmoqda..." : "Saqlash va Botni ulash"}
              </button>

              {tgInfo?.hasBot && (
                <button
                  type="button"
                  disabled={tgBusy}
                  className="btn btn-quiet h-10 text-miss-ink"
                  onClick={() => {
                    setTgBusy(true);
                    setTgNotice(null);
                    void (async () => {
                      try {
                        await api(`/telegram/admin/${botTarget.id}/bot`, { method: "DELETE" });
                        setTgNotice({ ok: true, text: "Telegram bot uzildi" });
                        const refreshed = await api<TelegramSettings>(`/telegram/admin/${botTarget.id}`);
                        setTgInfo(refreshed);
                        await load();
                      } catch (err) {
                        setTgNotice({ ok: false, text: errorMessage(err) });
                      } finally {
                        setTgBusy(false);
                      }
                    })();
                  }}
                >
                  Botni uzish
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
