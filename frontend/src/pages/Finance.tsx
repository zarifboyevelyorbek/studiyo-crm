import { useEffect, useMemo, useState, type ReactNode } from "react";
import { api, errorMessage } from "../api";
import AppHeader from "../components/AppHeader";
import MonthSwitch from "../components/MonthSwitch";
import {
  addMonths,
  formatMoney,
  formatNumber,
  monthName,
  monthTitle,
  tashkentMonth,
} from "../time";
import type { MonthReport, YearReport } from "../types";

const decimal = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");

interface RowProps {
  label: string;
  value: string;
  cur?: number;
  prev?: number;
  money?: boolean;
  worseWhenUp?: boolean; // xarajat, kelmaganlar kabi: oshsa yomon
  strong?: boolean;
}

// Hisobot varag'idagi bitta qator: nom, qiymat va o'tgan oyga nisbatan farq
function Row({ label, value, cur, prev, money, worseWhenUp, strong }: RowProps) {
  let delta: ReactNode = null;
  if (cur !== undefined && prev !== undefined && cur !== prev) {
    const diff = cur - prev;
    const good = worseWhenUp ? diff < 0 : diff > 0;
    const abs = Math.abs(diff);
    const text = `${diff > 0 ? "+" : "−"}${money ? formatNumber(abs) : decimal(abs)}`;
    delta = (
      <span className={`ml-2 text-xs font-normal ${good ? "text-ok-ink" : "text-miss-ink"}`}>
        {text}
      </span>
    );
  }

  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <dt className="text-sm text-ink-soft">{label}</dt>
      <dd className={`text-right ${strong ? "font-display text-xl font-semibold" : "font-medium"}`}>
        {value}
        {delta}
      </dd>
    </div>
  );
}

export default function Finance() {
  const currentMonth = tashkentMonth();
  const [month, setMonth] = useState(currentMonth);
  const [year, setYear] = useState(Number(currentMonth.slice(0, 4)));
  const [report, setReport] = useState<MonthReport | null>(null);
  const [yearReport, setYearReport] = useState<YearReport | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setError("");
    api<MonthReport>(`/finance/reports/month?month=${month}`)
      .then((r) => {
        if (!cancelled) setReport(r);
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e));
      });
    return () => {
      cancelled = true;
    };
  }, [month]);

  useEffect(() => {
    let cancelled = false;
    api<YearReport>(`/finance/reports/year?year=${year}`)
      .then((r) => {
        if (!cancelled) setYearReport(r);
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e));
      });
    return () => {
      cancelled = true;
    };
  }, [year]);

  const [monthYear, monthNum] = month.split("-").map(Number);

  const maxDaily = useMemo(
    () => Math.max(1, ...(report?.daily.flatMap((d) => [d.turnover, d.collected]) ?? [])),
    [report],
  );
  const serviceTotal = report?.byService.reduce((s, x) => s + x.revenue, 0) ?? 0;

  const k = report?.kpi;
  const p = report?.previous;

  return (
    <div className="min-h-screen">
      <AppHeader />

      <main className="mx-auto max-w-5xl px-4 pb-16 pt-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-ink-soft">Moliya hisoboti</p>
            <h1 className="font-display text-4xl font-bold leading-none tracking-tight">
              {monthTitle(month)}
            </h1>
          </div>
          <MonthSwitch
            label="Joriy oy"
            onPrev={() => setMonth(addMonths(month, -1))}
            onNext={() => setMonth(addMonths(month, 1))}
            onNow={() => setMonth(currentMonth)}
          />
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-miss-wash p-3 text-sm text-miss-ink">{error}</div>
        )}

        {!k || !p || !report ? (
          <p className="text-sm text-ink-soft">Yuklanmoqda...</p>
        ) : (
          <>
            {/* Asosiy natija, oddiy gap bilan */}
            <p className="max-w-3xl font-display text-2xl font-semibold leading-snug tracking-tight sm:text-3xl">
              {k.bookings === 0
                ? "Bu oyda hali bron bo'lmagan."
                : `${monthName(monthNum)} oyida ${k.clients} ta mijoz keldi, aylanma ${formatMoney(k.turnover)}.`}
            </p>
            <p className="mb-6 mt-2 max-w-3xl text-sm text-ink-soft">
              Kassaga {formatMoney(k.collected)} tushdi, xarajat {formatMoney(k.expenses)}, sof foyda{" "}
              <span className={k.net < 0 ? "font-medium text-rec" : "font-medium text-ink"}>
                {formatMoney(k.net)}
              </span>
              .
            </p>

            {/* Hisobot varag'i */}
            <section className="overflow-hidden rounded-2xl glass">
              <div className="grid divide-y divide-line md:grid-cols-2 md:divide-x md:divide-y-0">
                <dl className="px-5 py-4">
                  <h2 className="mb-1 font-display text-lg font-semibold tracking-tight">
                    Mijozlar va bronlar
                  </h2>
                  <Row label="Kelgan mijozlar" value={String(k.clients)} cur={k.clients} prev={p.clients} />
                  <Row label="Yangi mijozlar" value={String(k.newClients)} cur={k.newClients} prev={p.newClients} />
                  <Row label="Bronlar" value={String(k.bookings)} cur={k.bookings} prev={p.bookings} />
                  <Row label="Ishlangan soat" value={decimal(k.hours)} cur={k.hours} prev={p.hours} />
                  <Row label="O'rtacha chek" value={formatMoney(k.avgCheck)} cur={k.avgCheck} prev={p.avgCheck} money />
                  <Row label="Kelmaganlar" value={String(k.noShows)} cur={k.noShows} prev={p.noShows} worseWhenUp />
                  <Row label="Bekor qilinganlar" value={String(k.cancelled)} cur={k.cancelled} prev={p.cancelled} worseWhenUp />
                </dl>

                <dl className="px-5 py-4">
                  <h2 className="mb-1 font-display text-lg font-semibold tracking-tight">Pul</h2>
                  <Row label="Aylanma (hisoblangan)" value={formatMoney(k.turnover)} cur={k.turnover} prev={p.turnover} money />
                  <Row label="Chegirmalar" value={formatMoney(k.discounts)} cur={k.discounts} prev={p.discounts} money worseWhenUp />
                  <Row label="Tushgan pul" value={formatMoney(k.collected)} cur={k.collected} prev={p.collected} money />
                  <Row label="Xarajat" value={formatMoney(k.expenses)} cur={k.expenses} prev={p.expenses} money worseWhenUp />
                  <Row label="Sof foyda" value={formatMoney(k.net)} cur={k.net} prev={p.net} money strong />
                  <Row
                    label={`Mijozlar qarzi (${report.debt.count} ta bron)`}
                    value={formatMoney(report.debt.total)}
                  />
                </dl>
              </div>
              <p className="border-t border-line bg-panel px-5 py-3 text-xs text-ink-soft">
                Aylanma bron vaqti bo'yicha hisoblanadi, tushgan pul esa kassaga haqiqatda kelgan
                to'lovlar. Yonidagi raqam o'tgan oyga nisbatan farq. Qarz hamma vaqt bo'yicha, hozirgi
                holat.
              </p>
            </section>

            {/* Kunlik grafik */}
            <section className="mt-8">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-xl font-semibold tracking-tight">Kunlik harakat</h2>
                {selectedDay && (() => {
                  const d = report.daily.find((x) => x.date === selectedDay);
                  if (!d) return null;
                  return (
                    <span className="text-xs font-medium text-ink-soft">
                      {Number(d.date.slice(8))}-{monthName(monthNum)}: aylanma{" "}
                      <span className="text-ink">{formatMoney(d.turnover)}</span>, tushgan{" "}
                      <span className="text-ok-ink">{formatMoney(d.collected)}</span>
                    </span>
                  );
                })()}
              </div>
              <div className="rounded-2xl glass p-4">
                <div className="mb-3 flex gap-4 text-xs text-ink-soft">
                  <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-sm bg-accent" /> Aylanma
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-sm bg-ok" /> Tushgan pul
                  </span>
                </div>

                <div className="flex h-40 items-end gap-[3px] border-b border-line">
                  {report.daily.map((d) => (
                    <button
                      key={d.date}
                      type="button"
                      onClick={() => setSelectedDay(d.date === selectedDay ? null : d.date)}
                      className={`flex h-full flex-1 items-end gap-px rounded-t transition-opacity ${
                        selectedDay && selectedDay !== d.date ? "opacity-45" : ""
                      }`}
                      title={`${Number(d.date.slice(8))}-${monthName(monthNum)}: aylanma ${formatMoney(d.turnover)}, tushgan ${formatMoney(d.collected)}`}
                    >
                      <div
                        className="w-1/2 rounded-t-sm bg-accent"
                        style={{ height: d.turnover > 0 ? `${Math.max(3, (d.turnover / maxDaily) * 100)}%` : 0 }}
                      />
                      <div
                        className="w-1/2 rounded-t-sm bg-ok"
                        style={{ height: d.collected > 0 ? `${Math.max(3, (d.collected / maxDaily) * 100)}%` : 0 }}
                      />
                    </button>
                  ))}
                </div>
                <div className="mt-1 flex gap-[3px] text-[10px] text-ink-soft">
                  {report.daily.map((d, i) => (
                    <span key={d.date} className="flex-1 text-center">
                      {i % 5 === 0 || i === report.daily.length - 1 ? Number(d.date.slice(8)) : ""}
                    </span>
                  ))}
                </div>
              </div>
            </section>

            {/* Xizmatlar va mijozlar */}
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              <section className="rounded-2xl glass px-5 py-4">
                <h2 className="mb-2 font-display text-lg font-semibold tracking-tight">
                  Xizmatlar bo'yicha daromad
                </h2>
                {report.byService.length === 0 ? (
                  <p className="py-2 text-sm text-ink-soft">Bu oyda xizmat ko'rsatilmagan.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {report.byService.map((s) => {
                      const share = serviceTotal ? (s.revenue / serviceTotal) * 100 : 0;
                      return (
                        <li key={s.name} className="py-2.5">
                          <div className="flex items-baseline justify-between gap-3 text-sm">
                            <span className="font-medium">
                              {s.name}
                              <span className="ml-2 font-normal text-ink-soft">{s.count} ta bron</span>
                            </span>
                            <span>
                              {formatMoney(s.revenue)}
                              <span className="ml-2 text-xs text-ink-soft">{Math.round(share)}%</span>
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 rounded-full bg-console">
                            <div
                              className="h-full rounded-full bg-accent"
                              style={{ width: `${share}%` }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section className="rounded-2xl glass px-5 py-4">
                <h2 className="mb-2 font-display text-lg font-semibold tracking-tight">
                  Eng ko'p to'laydigan mijozlar
                </h2>
                {report.topClients.length === 0 ? (
                  <p className="py-2 text-sm text-ink-soft">Bu oyda mijoz bo'lmagan.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {report.topClients.map((c) => (
                      <li key={c.id} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
                        <span>
                          <span className="font-medium">{c.name}</span>
                          <span className="ml-2 text-ink-soft">{c.visits} ta bron</span>
                          <span className="block text-xs text-ink-soft">{c.phone}</span>
                        </span>
                        <span className="font-medium">{formatMoney(c.total)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}

        {/* Yil jadvali */}
        <section className="mt-10">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold tracking-tight">Yil bo'yicha</h2>
            <MonthSwitch
              label={String(year)}
              onPrev={() => setYear(year - 1)}
              onNext={() => setYear(year + 1)}
            />
          </div>

          {/* Mobil uchun yillik kartochkalar */}
          <div className="space-y-2.5 md:hidden">
            {yearReport?.months.map((r) => {
              const selected = year === monthYear && r.month === monthNum;
              const empty = r.bookings === 0 && r.collected === 0 && r.expenses === 0;
              return (
                <button
                  key={r.month}
                  onClick={() => {
                    setMonth(`${year}-${String(r.month).padStart(2, "0")}`);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={`glass block w-full rounded-2xl p-4 text-left ${
                    selected ? "ring-2 ring-accent" : ""
                  } ${empty ? "opacity-65" : ""}`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-lg font-semibold capitalize">
                      {monthName(r.month)}
                    </span>
                    <span className={`font-semibold ${r.net < 0 ? "text-rec" : "text-ok-ink"}`}>
                      {formatMoney(r.net)}
                    </span>
                  </div>
                  <div className="mt-1.5 grid grid-cols-3 gap-2 text-xs text-ink-soft">
                    <div>
                      <div>Bron: {r.bookings}</div>
                      <div>Mijoz: {r.clients}</div>
                    </div>
                    <div>
                      <div>Aylanma</div>
                      <div className="font-medium text-ink">{formatNumber(r.turnover)}</div>
                    </div>
                    <div className="text-right">
                      <div>Tushum / Xarajat</div>
                      <div className="font-medium text-ink">
                        {formatNumber(r.collected)} / {formatNumber(r.expenses)}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
            {yearReport && (
              <div className="glass-strong rounded-2xl p-4">
                <div className="flex items-baseline justify-between gap-2 font-semibold">
                  <span>{year}-yil jami</span>
                  <span className={yearReport.totals.net < 0 ? "text-rec" : "text-ok-ink"}>
                    {formatMoney(yearReport.totals.net)}
                  </span>
                </div>
                <div className="mt-1.5 flex justify-between text-xs text-ink-soft">
                  <span>
                    {yearReport.totals.clients} mijoz, {yearReport.totals.bookings} bron
                  </span>
                  <span>
                    Tushum {formatNumber(yearReport.totals.collected)}, xarajat{" "}
                    {formatNumber(yearReport.totals.expenses)}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="hidden overflow-x-auto rounded-2xl glass md:block">
            <table className="w-full min-w-[40rem] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-soft">
                  <th className="px-4 py-2.5 font-medium">Oy</th>
                  <th className="px-3 py-2.5 text-right font-medium">Mijoz</th>
                  <th className="px-3 py-2.5 text-right font-medium">Bron</th>
                  <th className="px-3 py-2.5 text-right font-medium">Soat</th>
                  <th className="px-3 py-2.5 text-right font-medium">Aylanma</th>
                  <th className="px-3 py-2.5 text-right font-medium">Tushum</th>
                  <th className="px-3 py-2.5 text-right font-medium">Xarajat</th>
                  <th className="px-4 py-2.5 text-right font-medium">Foyda</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {yearReport?.months.map((r) => {
                  const selected = year === monthYear && r.month === monthNum;
                  const empty = r.bookings === 0 && r.collected === 0 && r.expenses === 0;
                  return (
                    <tr
                      key={r.month}
                      onClick={() => {
                        setMonth(`${year}-${String(r.month).padStart(2, "0")}`);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className={`cursor-pointer hover:bg-panel ${selected ? "bg-panel font-medium" : ""} ${
                        empty ? "text-ink-soft" : ""
                      }`}
                    >
                      <td className="px-4 py-2.5 capitalize">{monthName(r.month)}</td>
                      <td className="px-3 py-2.5 text-right">{r.clients}</td>
                      <td className="px-3 py-2.5 text-right">{r.bookings}</td>
                      <td className="px-3 py-2.5 text-right">{decimal(r.hours)}</td>
                      <td className="px-3 py-2.5 text-right">{formatNumber(r.turnover)}</td>
                      <td className="px-3 py-2.5 text-right">{formatNumber(r.collected)}</td>
                      <td className="px-3 py-2.5 text-right">{formatNumber(r.expenses)}</td>
                      <td className={`px-4 py-2.5 text-right ${r.net < 0 ? "text-rec" : ""}`}>
                        {formatNumber(r.net)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              {yearReport && (
                <tfoot>
                  <tr className="border-t-2 border-line font-semibold">
                    <td className="px-4 py-3">{year}-yil jami</td>
                    <td className="px-3 py-3 text-right">{yearReport.totals.clients}</td>
                    <td className="px-3 py-3 text-right">{yearReport.totals.bookings}</td>
                    <td className="px-3 py-3 text-right">{decimal(yearReport.totals.hours)}</td>
                    <td className="px-3 py-3 text-right">{formatNumber(yearReport.totals.turnover)}</td>
                    <td className="px-3 py-3 text-right">{formatNumber(yearReport.totals.collected)}</td>
                    <td className="px-3 py-3 text-right">{formatNumber(yearReport.totals.expenses)}</td>
                    <td className={`px-4 py-3 text-right ${yearReport.totals.net < 0 ? "text-rec" : ""}`}>
                      {formatNumber(yearReport.totals.net)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          <p className="mt-2 text-xs text-ink-soft">
            Summalar so'mda. Yil jamidagi "Mijoz" yil davomida kelgan turli mijozlar soni. Oy qatorini
            bossangiz, o'sha oy hisoboti yuqorida ochiladi.
          </p>
        </section>
      </main>
    </div>
  );
}
