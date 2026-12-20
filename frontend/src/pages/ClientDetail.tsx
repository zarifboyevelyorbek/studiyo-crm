import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, errorMessage } from "../api";
import AppHeader from "../components/AppHeader";
import BookingDetails from "../components/BookingDetails";
import { formatDateFull, formatMoney, formatTime } from "../time";
import { paymentLabel, sourceLabel, statusLabel, type ClientHistory, type TelegramSettings } from "../types";
import { payDot, tone } from "../ui";

function Line({ label, value, alert }: { label: string; value: string; alert?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <dt className="text-sm text-ink-soft">{label}</dt>
      <dd className={`text-right font-medium ${alert ? "text-rec" : ""}`}>{value}</dd>
    </div>
  );
}

export default function ClientDetail() {
  const { id } = useParams();
  const [data, setData] = useState<ClientHistory | null>(null);
  const [botUsername, setBotUsername] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const [history, tg] = await Promise.all([
        api<ClientHistory>(`/clients/${id}/history`),
        api<TelegramSettings>("/telegram/settings").catch(() => null),
      ]);
      setData(history);
      setBotUsername(tg?.hasBot ? tg.botUsername : null);
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const c = data?.client;
  const s = data?.summary;
  const name = c ? `${c.firstName} ${c.lastName}` : "";

  return (
    <div className="min-h-screen">
      <AppHeader />

      <main className="mx-auto max-w-5xl px-4 pb-16 pt-6">
        <Link to="/mijozlar" className="inline-flex items-center gap-1 py-1.5 text-sm text-ink-soft hover:text-ink">
          ← Mijozlar
        </Link>

        {error && (
          <div className="mt-4 rounded-lg bg-miss-wash p-3 text-sm text-miss-ink">{error}</div>
        )}

        {!c || !s || !data ? (
          !error && <p className="mt-4 text-sm text-ink-soft">Yuklanmoqda...</p>
        ) : (
          <>
            <div className="mb-5 mt-3">
              <h1 className="font-display text-3xl font-bold leading-none tracking-tight sm:text-4xl">{name}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <a
                  href={`tel:${c.phone}`}
                  className="inline-flex items-center rounded-full bg-accent/10 px-3.5 py-1.5 text-sm font-medium text-accent hover:bg-accent/15"
                >
                  {c.phone}
                </a>
                {c.telegramChatId ? (
                  <span className="inline-flex items-center rounded-full bg-ok-wash px-3 py-1.5 text-xs font-medium text-ok-ink">
                    Telegram ulangan {c.telegramUsername ? `(${c.telegramUsername})` : ""}
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-ink-soft">
                    Telegram ulanmagan
                  </span>
                )}
                {botUsername && !c.telegramChatId && (
                  <button
                    type="button"
                    onClick={() => {
                      const url = `https://t.me/${botUsername}?start=client_${c.id}`;
                      void navigator.clipboard?.writeText(url);
                      setCopiedInvite(true);
                      setTimeout(() => setCopiedInvite(false), 2500);
                    }}
                    className="btn btn-quiet h-8 px-3 text-xs"
                  >
                    {copiedInvite ? "Nusxalandi ✓" : "Telegram taklif havolasi"}
                  </button>
                )}
              </div>
            </div>

            <p className="max-w-3xl font-display text-2xl font-semibold leading-snug tracking-tight sm:text-3xl">
              {s.visits === 0
                ? `${name} hali kelmagan.`
                : `${name} ${s.visits} marta kelgan, jami ${formatMoney(s.totalPaid)} to'lagan.`}
            </p>
            <p className="mb-6 mt-2 text-sm">
              {s.debt > 0 ? (
                <span className="font-medium text-rec">Qarzi bor: {formatMoney(s.debt)}.</span>
              ) : (
                <span className="text-ink-soft">Qarzi yo'q.</span>
              )}
              {s.upcoming > 0 && (
                <span className="text-ink-soft"> Kutilayotgan bronlar: {s.upcoming} ta.</span>
              )}
            </p>

            <section className="overflow-hidden rounded-2xl glass">
              <div className="grid divide-y divide-line md:grid-cols-2 md:divide-x md:divide-y-0">
                <dl className="px-5 py-3">
                  <Line label="Birinchi kelgan" value={s.firstVisit ? formatDateFull(s.firstVisit) : "—"} />
                  <Line label="Oxirgi kelgan" value={s.lastVisit ? formatDateFull(s.lastVisit) : "—"} />
                  <Line label="Mijoz sifatida qo'shilgan" value={formatDateFull(c.createdAt)} />
                  <Line label="Qayerdan kelgan" value={c.source ? (sourceLabel[c.source] ?? c.source) : "—"} />
                </dl>
                <dl className="px-5 py-3">
                  <Line label="Hisoblangan summa" value={formatMoney(s.totalBilled)} />
                  <Line label="To'lagan" value={formatMoney(s.totalPaid)} />
                  <Line label="Qarz" value={formatMoney(s.debt)} alert={s.debt > 0} />
                </dl>
              </div>
              {c.note && (
                <p className="border-t border-line bg-panel px-5 py-3 text-sm text-ink-soft">
                  Izoh: {c.note}
                </p>
              )}
            </section>

            <section className="mt-8">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-tight">
                Tashriflar tarixi
              </h2>

              {data.bookings.length === 0 ? (
                <div className="rounded-2xl glass p-6 text-center text-sm text-ink-soft">
                  Bu mijozning hali broni yo'q.
                </div>
              ) : (
                <ul className="divide-y divide-line overflow-hidden rounded-2xl glass">
                  {data.bookings.map((b) => {
                    const isDebt = b.isPast && b.remaining > 0;
                    return (
                      <li key={b.id}>
                        <button
                          onClick={() => setOpenId(b.id)}
                          className="block w-full px-4 py-3.5 text-left hover:bg-panel"
                        >
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <span className="font-medium">
                                  {formatDateFull(b.startAt)}, {formatTime(b.startAt)}–
                                  {formatTime(b.endAt)}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${tone[b.status].chip}`}
                                >
                                  {statusLabel[b.status]}
                                </span>
                                {!b.isPast && b.status !== "CANCELLED" && (
                                  <span className="rounded-full bg-console px-2 py-0.5 text-xs text-ink-soft">
                                    Kelajakda
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 text-sm">
                                {b.items.map((i, idx) => (
                                  <div key={idx}>
                                    {i.name}
                                    <span className="text-ink-soft">
                                      , {i.quantity} {i.unit}, {formatMoney(i.lineTotal)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="flex items-center justify-between border-t border-line/60 pt-2 text-sm sm:block sm:shrink-0 sm:border-t-0 sm:pt-0 sm:text-right">
                              <div className="font-medium">{formatMoney(b.total)}</div>
                              {b.status === "CANCELLED" ? (
                                <div className="mt-0.5 text-xs text-ink-soft">Hisobga olinmaydi</div>
                              ) : (
                                <div className="mt-0.5 flex items-center justify-end gap-1.5 text-xs text-ink-soft">
                                  <span className={`size-2 rounded-full ${payDot[b.paymentStatus]}`} />
                                  {paymentLabel[b.paymentStatus]}
                                </div>
                              )}
                              {b.status !== "CANCELLED" && b.paidAmount > 0 && (
                                <div className="mt-0.5 text-xs text-ink-soft">
                                  To'langan: {formatMoney(b.paidAmount)}
                                </div>
                              )}
                              {isDebt && (
                                <div className="mt-0.5 text-xs font-medium text-rec">
                                  Qarz: {formatMoney(b.remaining)}
                                </div>
                              )}
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mt-2 text-xs text-ink-soft">
                Bronni bossangiz, to'lovlar tarixi ochiladi va qarzni shu yerning o'zida to'lash mumkin.
              </p>
            </section>
          </>
        )}
      </main>

      {openId !== null && (
        <BookingDetails bookingId={openId} onClose={() => setOpenId(null)} onChanged={() => void load()} />
      )}
    </div>
  );
}
