import { useEffect, useMemo, useState } from "react";
import { api, errorMessage } from "../api";
import AppHeader from "../components/AppHeader";
import BookingDetails from "../components/BookingDetails";
import BookingForm from "../components/BookingForm";
import DateNav from "../components/DateNav";
import DayTimeline from "../components/DayTimeline";
import { dayParts, dayRange, formatMoney, formatTime, tashkentToday } from "../time";
import { paymentLabel, statusLabel, type BookingListItem } from "../types";
import { payDot, tone } from "../ui";

const formatHours = (minutes: number) =>
  String(Math.round((minutes / 60) * 10) / 10).replace(".", ",");

export default function Calendar() {
  const [date, setDate] = useState(tashkentToday());
  const [bookings, setBookings] = useState<BookingListItem[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const [mobileView, setMobileView] = useState<"timeline" | "list">("timeline");

  const reload = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    let cancelled = false;
    const { from, to } = dayRange(date);
    setLoading(true);
    setError("");

    api<BookingListItem[]>(
      `/bookings?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    )
      .then((data) => {
        if (!cancelled) setBookings(data);
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [date, reloadKey]);

  const active = useMemo(() => bookings.filter((b) => b.status !== "CANCELLED"), [bookings]);

  const summary = useMemo(() => {
    if (active.length === 0) return "Bu kun bo'sh.";
    const minutes = active.reduce(
      (sum, b) => sum + (new Date(b.endAt).getTime() - new Date(b.startAt).getTime()) / 60_000,
      0,
    );
    const total = active.reduce((sum, b) => sum + b.total, 0);
    const paid = active.reduce((sum, b) => sum + b.paidAmount, 0);
    return `${active.length} ta bron, jami ${formatHours(minutes)} soat. Hisoblangan ${formatMoney(total)}, shundan ${formatMoney(paid)} to'langan.`;
  }, [active]);

  const parts = dayParts(date);
  const isToday = date === tashkentToday();

  return (
    <div className="min-h-screen">
      <AppHeader />

      <main className="mx-auto max-w-5xl px-4 pb-10 pt-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-ink-soft">
              {parts.weekday}, {parts.year}
              {isToday ? " (bugun)" : ""}
            </p>
            <h1 className="font-display text-4xl font-bold leading-none tracking-tight">
              {parts.day}-{parts.month}
            </h1>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <DateNav date={date} onChange={setDate} />
            <button onClick={() => setShowForm(true)} className="btn btn-primary w-full sm:w-auto">
              <span className="size-2.5 rounded-full bg-rec ring-2 ring-white" />
              Yangi bron
            </button>
          </div>
        </div>

        <p className="mb-4 max-w-xl text-sm text-ink-soft">{loading ? "Yuklanmoqda..." : summary}</p>

        {error && (
          <div className="mb-4 rounded-xl bg-miss-wash p-3 text-sm text-miss-ink">{error}</div>
        )}

        <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-console p-1 text-sm lg:hidden">
          <button
            onClick={() => setMobileView("timeline")}
            className={`rounded-lg py-2 font-medium transition-colors ${
              mobileView === "timeline" ? "bg-white text-ink shadow-sm" : "text-ink-soft"
            }`}
          >
            Vaqt jadvali
          </button>
          <button
            onClick={() => setMobileView("list")}
            className={`rounded-lg py-2 font-medium transition-colors ${
              mobileView === "list" ? "bg-white text-ink shadow-sm" : "text-ink-soft"
            }`}
          >
            Ro'yxat ({active.length})
          </button>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
          <div className={mobileView === "timeline" ? "block" : "hidden lg:block"}>
            <DayTimeline
              date={date}
              bookings={active}
              onOpen={setOpenId}
              onCreate={() => setShowForm(true)}
            />
          </div>

          <section className={mobileView === "list" ? "block" : "hidden lg:block"}>
            <h2 className="mb-3 hidden font-display text-xl font-semibold tracking-tight lg:block">
              Kun bronlari
            </h2>

            {active.length === 0 ? (
              <div className="glass rounded-2xl p-6 text-center text-sm text-ink-soft">
                Bu kunga hali bron yo'q.
              </div>
            ) : (
              <div className="space-y-3">
                {active.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setOpenId(b.id)}
                    className={`glass-card block w-full rounded-2xl border-l-4 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-xl ${tone[b.status].clip}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate font-display text-lg font-semibold leading-tight">
                          {b.client.firstName} {b.client.lastName}
                        </div>
                        <div className="mt-0.5 text-sm font-medium text-ink/80">
                          {formatTime(b.startAt)}–{formatTime(b.endAt)}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${tone[b.status].chip}`}
                      >
                        {statusLabel[b.status]}
                      </span>
                    </div>
                    <div className="mt-2 truncate text-sm text-ink-soft">
                      {b.items.map((i) => i.service.name).join(", ")}
                    </div>
                    <div className="mt-2 flex items-center justify-between text-sm">
                      <span className="font-medium">{formatMoney(b.total)}</span>
                      <span className="flex items-center gap-1.5 text-xs text-ink-soft">
                        <span className={`size-2 rounded-full ${payDot[b.paymentStatus]}`} />
                        {paymentLabel[b.paymentStatus]}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      {showForm && (
        <BookingForm
          defaultDate={date}
          onClose={() => setShowForm(false)}
          onCreated={() => {
            setShowForm(false);
            reload();
          }}
        />
      )}
      {openId !== null && (
        <BookingDetails bookingId={openId} onClose={() => setOpenId(null)} onChanged={reload} />
      )}

      {/* Telefonda tezkor bron qo'shish tugmasi */}
      <button
        onClick={() => setShowForm(true)}
        aria-label="Yangi bron"
        className="btn btn-primary fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 h-12 rounded-full px-4 shadow-xl sm:hidden"
      >
        <span className="size-2.5 rounded-full bg-rec ring-2 ring-white" />
        <span>+ Bron</span>
      </button>
    </div>
  );
}
