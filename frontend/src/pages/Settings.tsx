import { useCallback, useEffect, useState, type ReactNode } from "react";
import { api, errorMessage } from "../api";
import AppDownloadsCard from "../components/AppDownloadsCard";
import AppHeader from "../components/AppHeader";
import { formatDateTime, formatMoney } from "../time";
import {
  smsStatusLabel,
  smsTypeLabel,
  type Account,
  type Category,
  type Client,
  type Service,
  type SmsLogItem,
  type SmsStatusInfo,
  type TelegramSettings,
} from "../types";

function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="glass mb-5 rounded-2xl px-5 py-4">
      <h2 className="font-display text-lg font-semibold tracking-tight">{title}</h2>
      {hint && <p className="mb-2 text-sm text-ink-soft">{hint}</p>}
      {children}
    </section>
  );
}

function ServiceRow({
  s,
  onChanged,
  onError,
}: {
  s: Service;
  onChanged: () => void;
  onError: (m: string) => void;
}) {
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState(s.name);
  const [price, setPrice] = useState(String(s.price));

  async function save(patch: Record<string, unknown>) {
    try {
      await api(`/services/${s.id}`, { method: "PATCH", body: patch });
      setEdit(false);
      onChanged();
    } catch (e) {
      onError(errorMessage(e));
    }
  }

  if (edit) {
    return (
      <li className="flex flex-col gap-2 py-3 sm:flex-row sm:flex-wrap sm:items-center">
        <input value={name} onChange={(e) => setName(e.target.value)} className="field sm:min-w-40 sm:flex-1" />
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="field min-w-0 flex-1 sm:w-36 sm:flex-none"
          />
          <button
            onClick={() => {
              const trimmed = name.trim();
              const p = Math.floor(Number(price));
              if (!trimmed || price === "" || Number.isNaN(p) || p < 0) {
                onError("Xizmat nomi va to'g'ri narxni kiriting");
                return;
              }
              void save({ name: trimmed, price: p });
            }}
            className="btn btn-primary h-10"
          >
            Saqlash
          </button>
          <button
            onClick={() => {
              setName(s.name);
              setPrice(String(s.price));
              setEdit(false);
            }}
            className="btn btn-quiet h-10"
          >
            Bekor
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className={`flex items-center justify-between gap-3 py-3 ${s.isActive ? "" : "text-ink-soft"}`}>
      <div className="min-w-0">
        <div className="font-medium">
          {s.name}
          {!s.isActive && <span className="ml-2 text-xs font-normal">(o'chirilgan)</span>}
        </div>
        <div className="text-sm text-ink-soft">
          {formatMoney(s.price)}, {s.pricingType === "HOURLY" ? "soatiga" : "bir martalik"}
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        <button onClick={() => setEdit(true)} className="btn btn-quiet h-9 px-3 text-sm">
          Tahrirlash
        </button>
        <button
          onClick={() => void save({ isActive: !s.isActive })}
          className="btn btn-quiet h-9 px-3 text-sm"
        >
          {s.isActive ? "O'chirish" : "Yoqish"}
        </button>
      </div>
    </li>
  );
}

export default function Settings() {
  const [services, setServices] = useState<Service[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [smsStatus, setSmsStatus] = useState<SmsStatusInfo | null>(null);
  const [smsLogs, setSmsLogs] = useState<SmsLogItem[]>([]);
  const [testSms, setTestSms] = useState({ phone: "", text: "" });
  const [smsNotice, setSmsNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const [newService, setNewService] = useState({ name: "", pricingType: "HOURLY", price: "" });
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [newCategory, setNewCategory] = useState({ name: "", kind: "EXPENSE" });
  const [pw, setPw] = useState({ current: "", next: "", again: "" });

  const [tg, setTg] = useState<TelegramSettings | null>(null);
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
  const [clients, setClients] = useState<Client[]>([]);
  const [testClientId, setTestClientId] = useState("");

  const load = useCallback(async () => {
    try {
      const [s, a, i, e, st, logs, tgData, cl] = await Promise.all([
        api<Service[]>("/services"),
        api<Account[]>("/finance/accounts"),
        api<Category[]>("/finance/categories?kind=INCOME"),
        api<Category[]>("/finance/categories?kind=EXPENSE"),
        api<SmsStatusInfo>("/sms/status"),
        api<SmsLogItem[]>("/sms"),
        api<TelegramSettings>("/telegram/settings"),
        api<Client[]>("/clients"),
      ]);
      setServices(s);
      setAccounts(a);
      setCategories([...i, ...e]);
      setSmsStatus(st);
      setSmsLogs(logs);
      setTg(tgData);
      setClients(cl);
      setTgForm((prev) => ({
        studioName: tgData.studioName || "",
        studioPhone: tgData.studioPhone || "",
        studioAddress: tgData.studioAddress || "",
        studioHours: tgData.studioHours || "",
        studioLat: tgData.studioLat !== null ? String(tgData.studioLat) : "",
        studioLng: tgData.studioLng !== null ? String(tgData.studioLng) : "",
        studioAbout: tgData.studioAbout || "",
        telegramBotToken: prev.telegramBotToken,
      }));
    } catch (err) {
      setNotice({ ok: false, text: errorMessage(err) });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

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

  const fail = (text: string) => setNotice({ ok: false, text });

  return (
    <div className="min-h-screen">
      <AppHeader />

      <main className="mx-auto max-w-3xl px-4 pb-16 pt-6">
        <h1 className="mb-5 font-display text-4xl font-bold leading-none tracking-tight">Sozlamalar</h1>

        {notice && (
          <div
            className={`mb-4 rounded-xl p-3 text-sm ${
              notice.ok ? "bg-ok-wash text-ok-ink" : "bg-miss-wash text-miss-ink"
            }`}
          >
            {notice.text}
          </div>
        )}

        <Card
          title="Xizmatlar va narxlar"
          hint="Narxni o'zgartirsangiz, faqat yangi bronlarga ta'sir qiladi. Eski bronlar narxi o'zgarmaydi."
        >
          <ul className="divide-y divide-line">
            {services.map((s) => (
              <ServiceRow
                key={`${s.id}-${s.name}-${s.price}-${s.isActive}`}
                s={s}
                onChanged={() => {
                  setNotice({ ok: true, text: "Saqlandi" });
                  void load();
                }}
                onError={fail}
              />
            ))}
          </ul>

          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <input
              value={newService.name}
              onChange={(e) => setNewService({ ...newService, name: e.target.value })}
              placeholder="Yangi xizmat nomi"
              className="field min-w-40 flex-1"
            />
            <select
              value={newService.pricingType}
              onChange={(e) => setNewService({ ...newService, pricingType: e.target.value })}
              className="field w-full sm:w-40"
            >
              <option value="HOURLY">Soatiga</option>
              <option value="FIXED">Bir martalik</option>
            </select>
            <input
              type="number"
              min={0}
              value={newService.price}
              onChange={(e) => setNewService({ ...newService, price: e.target.value })}
              placeholder="Narxi (so'm)"
              className="field w-full sm:w-36"
            />
            <button
              className="btn btn-primary h-10 w-full sm:w-auto"
              onClick={() => {
                const p = Math.floor(Number(newService.price));
                if (!newService.name.trim() || newService.price === "" || Number.isNaN(p) || p < 0) {
                  return fail("Nom va to'g'ri narxni kiriting");
                }
                void run(async () => {
                  await api("/services", {
                    method: "POST",
                    body: {
                      name: newService.name.trim(),
                      pricingType: newService.pricingType,
                      price: p,
                    },
                  });
                  setNewService({ name: "", pricingType: "HOURLY", price: "" });
                }, "Xizmat qo'shildi");
              }}
            >
              Qo'shish
            </button>
          </div>
        </Card>

        <Card
          title="Hisoblarning boshlang'ich qoldig'i"
          hint="Ilovadan foydalanishni boshlagan paytdagi haqiqiy pul miqdori. Keyingi kirim va chiqimlar shunga qo'shilib boradi."
        >
          <ul className="divide-y divide-line">
            {accounts.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <div className="font-medium">{a.name}</div>
                  <div className="text-sm text-ink-soft">Hozirgi qoldiq: {formatMoney(a.balance)}</div>
                </div>
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  <input
                    type="number"
                    value={drafts[a.id] ?? String(a.openingBalance)}
                    onChange={(e) => setDrafts({ ...drafts, [a.id]: e.target.value })}
                    className="field min-w-0 flex-1 sm:w-40 sm:flex-none"
                  />
                  <button
                    className="btn btn-quiet h-10"
                    onClick={() => {
                      const value = Math.floor(Number(drafts[a.id] ?? a.openingBalance));
                      if (Number.isNaN(value)) return fail("Summani to'g'ri kiriting");
                      void run(async () => {
                        await api(`/finance/accounts/${a.id}`, {
                          method: "PATCH",
                          body: { openingBalance: value },
                        });
                        setDrafts((d) => {
                          const next = { ...d };
                          delete next[a.id];
                          return next;
                        });
                      }, "Boshlang'ich qoldiq saqlandi");
                    }}
                  >
                    Saqlash
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Kirim va chiqim kategoriyalari">
          <div className="mb-3 flex flex-wrap gap-2">
            {categories.map((c) => (
              <span
                key={c.id}
                className={`rounded-full px-3 py-1 text-sm ${
                  c.kind === "INCOME" ? "bg-ok-wash text-ok-ink" : "bg-console text-ink"
                }`}
              >
                {c.name}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <input
              value={newCategory.name}
              onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
              placeholder="Yangi kategoriya"
              className="field min-w-40 flex-1"
            />
            <select
              value={newCategory.kind}
              onChange={(e) => setNewCategory({ ...newCategory, kind: e.target.value })}
              className="field w-36"
            >
              <option value="EXPENSE">Chiqim</option>
              <option value="INCOME">Kirim</option>
            </select>
            <button
              className="btn btn-primary h-10 w-full sm:w-auto"
              onClick={() => {
                if (!newCategory.name.trim()) return fail("Kategoriya nomini kiriting");
                void run(async () => {
                  await api("/finance/categories", {
                    method: "POST",
                    body: { name: newCategory.name.trim(), kind: newCategory.kind },
                  });
                  setNewCategory({ name: "", kind: newCategory.kind });
                }, "Kategoriya qo'shildi");
              }}
            >
              Qo'shish
            </button>
          </div>
        </Card>

        <Card
          title="SMS xabarnomalar"
          hint="Bron yaratilganda, ko'chirilganda va bekor qilinganda mijozlarga avtomatik SMS ketadi."
        >
          {smsStatus && (
            <div className="mb-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-panel px-3.5 py-2.5 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">
                    Provayder:{" "}
                    {smsStatus.provider === "gateway"
                      ? "Telefon SIM-karta (Gateway)"
                      : smsStatus.provider === "eskiz"
                        ? "Eskiz.uz"
                        : "Sinov rejimi (console)"}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      (smsStatus.provider === "eskiz" || smsStatus.provider === "gateway") &&
                      smsStatus.configured
                        ? "bg-ok-wash text-ok-ink"
                        : "bg-pending-wash text-pending-ink"
                    }`}
                  >
                    {smsStatus.provider === "gateway"
                      ? smsStatus.configured
                        ? "SIM-karta ulangan"
                        : "Gateway manzili kiritilmagan"
                      : smsStatus.provider === "eskiz"
                        ? smsStatus.configured
                          ? `Sozlangan (${smsStatus.from})`
                          : "Login/parol kiritilmagan"
                        : "Haqiqiy SMS yuborilmaydi"}
                  </span>
                </div>
                <div className="text-xs text-ink-soft">
                  Yuborildi: {smsStatus.counts.sent} · Kutilmoqda: {smsStatus.counts.pending} · Xato:{" "}
                  <span className={smsStatus.counts.failed > 0 ? "font-semibold text-rec" : ""}>
                    {smsStatus.counts.failed}
                  </span>
                </div>
              </div>

              {(smsStatus.provider === "console" || !smsStatus.configured) && (
                <div className="rounded-xl border border-pending bg-pending-wash p-3 text-xs leading-relaxed text-pending-ink">
                  {smsStatus.provider !== "eskiz" ? (
                    <>
                      Hozir SMS sinov rejimida (<code>SMS_PROVIDER=&quot;console&quot;</code>) — xabarlar
                      telefonga emas, faqat server konsoliga yoziladi. Haqiqiy SMS kelishi uchun{" "}
                      <code>.env</code> faylida <code>SMS_PROVIDER=&quot;eskiz&quot;</code>,{" "}
                      <code>ESKIZ_EMAIL</code> va <code>ESKIZ_PASSWORD</code> ni kiriting va serverni
                      qayta ishga tushiring.
                    </>
                  ) : (
                    <>
                      Eskiz tanlangan, lekin <code>.env</code> faylida <code>ESKIZ_EMAIL</code> yoki{" "}
                      <code>ESKIZ_PASSWORD</code> bo&apos;sh.
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col gap-2 border-b border-line pb-4 sm:flex-row sm:items-center">
            <input
              value={testSms.phone}
              onChange={(e) => setTestSms({ ...testSms, phone: e.target.value })}
              placeholder="Sinov telefoni: 90 123 45 67"
              inputMode="tel"
              className="field sm:w-48"
            />
            <input
              value={testSms.text}
              onChange={(e) => setTestSms({ ...testSms, text: e.target.value })}
              placeholder="Bo'sh qoldiring (Bu Eskiz dan test)"
              maxLength={300}
              className="field flex-1"
            />
            <button
              className="btn btn-primary h-10 w-full sm:w-auto"
              onClick={() => {
                if (!testSms.phone.trim()) {
                  setSmsNotice({ ok: false, text: "Telefon raqamini kiriting" });
                  return;
                }
                setSmsNotice(null);
                void (async () => {
                  try {
                    const res = await api<{ ok: boolean; provider: string }>("/sms/test", {
                      method: "POST",
                      body: {
                        phone: testSms.phone.trim(),
                        text: testSms.text.trim() || undefined,
                      },
                    });
                    setTestSms({ phone: "", text: "" });
                    if (res.provider === "console") {
                      setSmsNotice({
                        ok: false,
                        text: "Sinov rejimi: xabar faqat server konsoliga yozildi (Eskiz ulanmagan)",
                      });
                    } else {
                      setSmsNotice({ ok: true, text: "Test SMS yuborildi" });
                    }
                    await load();
                  } catch (err) {
                    setSmsNotice({ ok: false, text: errorMessage(err) });
                  }
                })();
              }}
            >
              Test SMS yuborish
            </button>
          </div>

          {smsNotice && (
            <div
              className={`mt-3 rounded-xl p-3 text-sm ${
                smsNotice.ok ? "bg-ok-wash text-ok-ink" : "bg-miss-wash text-miss-ink"
              }`}
            >
              {smsNotice.text}
            </div>
          )}

          {smsLogs.length === 0 ? (
            <p className="pt-3 text-sm text-ink-soft">Hali SMS yuborilmagan.</p>
          ) : (
            <ul className="mt-2 max-h-80 divide-y divide-line overflow-y-auto scroll-soft">
              {smsLogs.slice(0, 15).map((l) => (
                <li key={l.id} className="py-2.5 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-medium">{l.clientName || l.phone}</span>{" "}
                      <span className="text-xs text-ink-soft">
                        {l.phone} · {smsTypeLabel[l.type]}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          l.channel === "telegram"
                            ? "bg-accent/15 text-accent"
                            : "bg-white/10 text-ink-soft"
                        }`}
                      >
                        {l.channel === "telegram" ? "Telegram" : "SMS"}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          l.status === "SENT"
                            ? "bg-ok-wash text-ok-ink"
                            : l.status === "FAILED"
                              ? "bg-miss-wash text-miss-ink"
                              : "bg-pending-wash text-pending-ink"
                        }`}
                      >
                        {smsStatusLabel[l.status]}
                      </span>
                      {l.status !== "SENT" && (
                        <button
                          onClick={() => {
                            void run(async () => {
                              await api(`/sms/${l.id}/retry`, { method: "POST" });
                            }, "SMS qayta yuborishga qo'yildi");
                          }}
                          className="text-xs font-medium text-accent underline"
                        >
                          Qayta yuborish
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-ink-soft">{l.text}</p>
                  <div className="mt-0.5 text-[11px] text-ink-soft">
                    {l.sentAt
                      ? `Yuborildi: ${formatDateTime(l.sentAt)}`
                      : `Rejalashtirilgan: ${formatDateTime(l.scheduledAt)}`}
                    {l.attempts > 0 ? ` · ${l.attempts} urinish` : ""}
                  </div>
                  {l.error && <p className="mt-1 text-xs text-miss-ink">{l.error}</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="Studiya profili va Telegram Bot"
          hint="Har bir studiya o'z @BotFather botini ulashi mumkin. Mijozlar botdan bronlari, xizmat narxlari va studiya lokatsiyasini ko'radi."
        >
          {tg && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white/5 px-3 py-2.5 text-sm">
              <div>
                <span className="font-medium">Bot holati: </span>
                {tg.hasBot ? (
                  <span className="text-ok-ink font-medium">
                    Ulangan ({tg.botUsername ? `@${tg.botUsername}` : tg.maskedToken})
                  </span>
                ) : (
                  <span className="text-ink-soft">Ulanmagan</span>
                )}
              </div>
              <div className="text-xs text-ink-soft">
                Ulangan mijozlar: <b>{tg.stats.linkedClients}</b> / {tg.stats.totalClients}
              </div>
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
              placeholder="Ish vaqti (masalan: 09:00 - 22:00)"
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
            className="field mt-2.5 w-full py-2"
          />

          <div className="mt-2.5 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <input
              value={tgForm.studioLat}
              onChange={(e) => setTgForm({ ...tgForm, studioLat: e.target.value })}
              placeholder="Kenglik (Latitude, masalan: 41.311081)"
              className="field"
            />
            <input
              value={tgForm.studioLng}
              onChange={(e) => setTgForm({ ...tgForm, studioLng: e.target.value })}
              placeholder="Uzunlik (Longitude, masalan: 69.240562)"
              className="field"
            />
            <button
              type="button"
              className="btn btn-quiet h-10 px-3 text-xs whitespace-nowrap"
              onClick={() => {
                if (!navigator.geolocation) {
                  setTgNotice({ ok: false, text: "Brauzer joylashuvni aniqlashni qo'llab-quvvatlamaydi" });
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
              📍 Hozirgi joylashuv
            </button>
          </div>

          <div className="mt-3 rounded-xl border border-line bg-white/5 p-3">
            <label className="mb-1 block text-xs font-medium text-ink-soft">
              Telegram Bot Token (@BotFather dan olinadi)
            </label>
            <input
              type="password"
              value={tgForm.telegramBotToken}
              onChange={(e) => setTgForm({ ...tgForm, telegramBotToken: e.target.value })}
              placeholder={tg?.hasBot ? `Saqlangan: ${tg.maskedToken} (almashtirish uchun yangisini yozing)` : "1234567890:AAH..."}
              className="field w-full"
            />
            <p className="mt-1.5 text-[11px] text-ink-soft">
              1) Telegramda <b>@BotFather</b> ga kiring → <code>/newbot</code> → studiya nomini yozing → tokenni shu yerga qo&apos;ying.
            </p>
          </div>

          {tgNotice && (
            <div
              className={`mt-3 rounded-xl p-3 text-sm ${
                tgNotice.ok ? "bg-ok-wash text-ok-ink" : "bg-miss-wash text-miss-ink"
              }`}
            >
              {tgNotice.text}
            </div>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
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
                      "/telegram/settings",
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
                        ? `Saqlandi va @${res.botUsername} boti muvaffaqiyatli ulandi!`
                        : "Studiya profili saqlandi",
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

            {tg?.hasBot && (
              <button
                type="button"
                disabled={tgBusy}
                className="btn btn-quiet h-10 text-miss-ink"
                onClick={() => {
                  setTgBusy(true);
                  setTgNotice(null);
                  void (async () => {
                    try {
                      await api("/telegram/bot", { method: "DELETE" });
                      setTgNotice({ ok: true, text: "Telegram bot uzildi" });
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

          {tg?.hasBot && (
            <div className="mt-4 flex flex-col gap-2 border-t border-line pt-3 sm:flex-row">
              <select
                value={testClientId}
                onChange={(e) => setTestClientId(e.target.value)}
                className="field min-w-0 flex-1"
              >
                <option value="">Test xabar uchun mijozni tanlang...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.firstName} {c.lastName} ({c.phone})
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-quiet h-10 shrink-0"
                onClick={() => {
                  if (!testClientId) {
                    setTgNotice({ ok: false, text: "Mijozni tanlang" });
                    return;
                  }
                  setTgNotice(null);
                  void (async () => {
                    try {
                      await api("/telegram/test", {
                        method: "POST",
                        body: { clientId: Number(testClientId) },
                      });
                      setTgNotice({ ok: true, text: "Test Telegram xabari yuborildi!" });
                    } catch (err) {
                      setTgNotice({ ok: false, text: errorMessage(err) });
                    }
                  })();
                }}
              >
                Test Telegram yuborish
              </button>
            </div>
          )}
        </Card>

        <AppDownloadsCard />

        <Card title="Parolni almashtirish">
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
        </Card>
      </main>
    </div>
  );
}
