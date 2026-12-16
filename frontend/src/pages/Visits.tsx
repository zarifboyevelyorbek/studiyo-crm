import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../api";
import AppHeader from "../components/AppHeader";
import BookingDetails from "../components/BookingDetails";
import DateNav from "../components/DateNav";
import { dayParts, formatMoney, formatTime, tashkentToday } from "../time";
import { methodLabel, paymentLabel, statusLabel, type DayReport } from "../types";
import { payDot, tone } from "../ui";

const decimal = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");

export default function Visits() {
  const [date, setDate] = useState(tashkentToday());
  const [report, setReport] = useState<DayReport | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [openId, setOpenId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    api<DayReport>(`/finance/reports/day?date=${date}`)
      .then((r) => {
        if (!cancelled) setReport(r);
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [date, reloadKey]);

  const parts = dayParts(date);
  const today = tashkentToday();
  const isFuture = date > today;
  const s = report?.summary;

  const headline = !s
    ? ""
    : s.bookings === 0 && report.payments.length === 0
      ? isFuture
        ? "Bu kunga hali bron yo'q."
        : "Bu kunda mijoz kelmagan."
      : isFuture
        ? `${s.visitors} ta mijoz kelishi kutilmoqda, aylanma ${formatMoney(s.billed)}.`
        : `${s.visitors} ta mijoz keldi, aylanma ${formatMoney(s.billed)}.`;

  const methods = s
    ? (["CASH", "CARD", "TRANSFER"] as const)
        .filter((m) => s.byMethod[m] > 0)
        .map((m) => `${methodLabel[m].toLowerCase()} ${formatMoney(s.byMethod[m])}`)
        .join(", ")
    : "";

  return (
    <div className="min-h-screen">
      <AppHeader />

      <main className="mx-auto max-w-5xl px-4 pb-16 pt-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-ink-soft">
              Kunlik hisobot, {parts.weekday}
              {date === today ? " (bugun)" : ""}
            </p>
            <h1 className="font-display text-4xl font-bold leading-none tracking-tight">
              {parts.day}-{parts.month}
            </h1>
          </div>
          <DateNav date={date} onChange={setDate} />
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-miss-wash p-3 text-sm text-miss-ink">{error}</div>
        )}

        {!report || !s ? (
          <p className="text-sm text-ink-soft">{loading ? "Yuklanmoqda..." : ""}</p>
        ) : (
          <>
            <p className="max-w-3xl font-display text-2xl font-semibold leading-snug tracking-tight sm:text-3xl">
              {headline}
            </p>
            {(s.collected > 0 || s.remaining > 0 || s.noShows > 0) && (
              <p className="mt-2 max-w-3xl text-sm text-ink-soft">
                {s.collected > 0 && (
                  <>
                    Kassaga {formatMoney(s.collected)} tushdi
                    {methods ? ` (${methods})` : ""}.{" "}
                  </>
                )}
                {s.remaining > 0 && (
                  <>
                    Shu kun bronlaridan to'lanmagan:{" "}
                    <span className="font-medium text-rec">{formatMoney(s.remaining)}</span>.{" "}
                  </>
                )}
                {s.noShows > 0 && <>Kelmaganlar: {s.noShows} ta.</>}
              </p>
            )}
            {s.bookings > 0 && (
              <p className="mt-1 text-sm text-ink-soft">
                {s.bookings} ta bron, jami {decimal(s.hours)} soat.
              </p>
            )}

            {/* Kelgan mijozlar */}
            <section className="mt-7">
              <h2 className="mb-3 font-display text-xl font-semibold tracking-tight">
                {isFuture ? "Kutilayotgan bronlar" : "Kelgan mijozlar"}
              </h2>

              {report.visits.length === 0 ? (
                <div className="rounded-2xl glass p-6 text-center text-sm text-ink-soft">
                  Bu kunga bron yo'q.
                </div>
              ) : (
                <ul className="divide-y divide-line overflow-hidden rounded-2xl glass">
                  {report.visits.map((v) => (
                    <li key={v.bookingId}>
                      <button
                        onClick={() => setOpenId(v.bookingId)}
                        className="flex w-full flex-col gap-2 px-4 py-3.5 text-left hover:bg-panel sm:grid sm:grid-cols-[4.5rem_1fr_auto] sm:items-start sm:gap-3"
                      >
                        <div className="flex items-baseline justify-between sm:block">
                          <div>
                            <div className="font-display text-xl font-semibold leading-none">
                              {formatTime(v.startAt)}
                            </div>
                            <div className="mt-1 text-xs text-ink-soft">
                              {formatTime(v.endAt)} gacha
                            </div>
                          </div>
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-medium sm:hidden ${tone[v.status].chip}`}
                          >
                            {statusLabel[v.status]}
                          </span>
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="font-medium">{v.client.name}</span>
                            <span
                              className={`hidden rounded-full px-2 py-0.5 text-xs font-medium sm:inline-block ${tone[v.status].chip}`}
                            >
                              {statusLabel[v.status]}
                            </span>
                          </div>
                          <div className="text-sm text-ink-soft">{v.client.phone}</div>
                          <div className="mt-1 text-sm">
                            {v.items.map((i, idx) => (
                              <div key={idx}>
                                {i.name}
                                <span className="text-ink-soft">
                                  , {i.quantity} {i.unit}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center justify-between border-t border-line/60 pt-2 text-sm sm:block sm:border-t-0 sm:pt-0 sm:text-right">
                          <div className="font-medium">{formatMoney(v.total)}</div>
                          <div className="mt-0.5 flex items-center justify-end gap-1.5 text-xs text-ink-soft">
                            <span className={`size-2 rounded-full ${payDot[v.paymentStatus]}`} />
                            {paymentLabel[v.paymentStatus]}
                          </div>
                          {v.remaining > 0 && (
                            <div className="mt-0.5 text-xs font-medium text-rec">
                              Qolgan: {formatMoney(v.remaining)}
                            </div>
                          )}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {/* Kun to'lovlari */}
              <section className="rounded-2xl glass px-5 py-4">
                <h2 className="mb-2 font-display text-lg font-semibold tracking-tight">
                  Kassaga tushgan pul
                </h2>
                {report.payments.length === 0 ? (
                  <p className="py-2 text-sm text-ink-soft">Bu kunda to'lov qabul qilinmagan.</p>
                ) : (
                  <>
                    <ul className="divide-y divide-line">
                      {report.payments.map((p) => (
                        <li
                          key={p.id}
                          className="flex items-baseline justify-between gap-3 py-2.5 text-sm"
                        >
                          <span>
                            <span className="text-ink-soft">{formatTime(p.paidAt)}</span>{" "}
                            <Link to={`/mijozlar/${p.clientId}`} className="font-medium hover:text-accent">
                              {p.clientName}
                            </Link>
                            <span className="block text-xs text-ink-soft">
                              {methodLabel[p.method]}
                              {p.isAdvance ? ", avans" : ""}
                            </span>
                          </span>
                          <span className="font-medium">{formatMoney(p.amount)}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-1 flex justify-between border-t border-line pt-3 text-sm font-semibold">
                      <span>Jami</span>
                      <span>{formatMoney(s.collected)}</span>
                    </div>
                  </>
                )}
              </section>

              {/* Xizmatlar */}
              <section className="rounded-2xl glass px-5 py-4">
                <h2 className="mb-2 font-display text-lg font-semibold tracking-tight">
                  Xizmatlar bo'yicha
                </h2>
                {report.byService.length === 0 ? (
                  <p className="py-2 text-sm text-ink-soft">Bu kunda xizmat ko'rsatilmagan.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {report.byService.map((x) => (
                      <li
                        key={x.name}
                        className="flex items-baseline justify-between gap-3 py-2.5 text-sm"
                      >
                        <span className="font-medium">
                          {x.name}
                          <span className="ml-2 font-normal text-ink-soft">{x.count} ta bron</span>
                        </span>
                        <span>{formatMoney(x.revenue)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </main>

      {openId !== null && (
        <BookingDetails
          bookingId={openId}
          onClose={() => setOpenId(null)}
          onChanged={() => setReloadKey((k) => k + 1)}
        />
      )}
    </div>
  );
}
