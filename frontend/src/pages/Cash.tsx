import { useEffect, useMemo, useState } from "react";
import { api, errorMessage } from "../api";
import AppHeader from "../components/AppHeader";
import MonthSwitch from "../components/MonthSwitch";
import TransactionModal from "../components/TransactionModal";
import { addMonths, formatDateTime, formatMoney, monthTitle, tashkentMonth } from "../time";
import type { Account, Txn } from "../types";

type Kind = "INCOME" | "EXPENSE" | "TRANSFER";

const typeLabel: Record<Kind, string> = { INCOME: "Kirim", EXPENSE: "Chiqim", TRANSFER: "O'tkazma" };
const typeChip: Record<Kind, string> = {
  INCOME: "bg-ok-wash text-ok-ink",
  EXPENSE: "bg-miss-wash text-miss-ink",
  TRANSFER: "bg-done-wash text-done-ink",
};
const accountTypeLabel = { CASH: "Naqd pul", CARD: "Karta", BANK: "Bank hisobi" };

export default function Cash() {
  const currentMonth = tashkentMonth();
  const [month, setMonth] = useState(currentMonth);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [modal, setModal] = useState<Kind | null>(null);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const reload = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    let cancelled = false;
    const from = encodeURIComponent(`${month}-01T00:00:00+05:00`);
    const to = encodeURIComponent(`${addMonths(month, 1)}-01T00:00:00+05:00`);
    Promise.all([
      api<Account[]>("/finance/accounts"),
      api<Txn[]>(`/finance/transactions?from=${from}&to=${to}`),
    ])
      .then(([a, t]) => {
        if (cancelled) return;
        setAccounts(a);
        setTxns(t);
        setError("");
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e));
      });
    return () => {
      cancelled = true;
    };
  }, [month, reloadKey]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of txns) {
      if (t.voidedAt) continue;
      if (t.type === "INCOME") income += t.amount;
      else if (t.type === "EXPENSE") expense += t.amount;
    }
    return { income, expense };
  }, [txns]);

  const active = accounts.filter((a) => a.isActive);
  const totalMoney = active.reduce((s, a) => s + a.balance, 0);

  async function voidTxn(t: Txn) {
    const reason = window.prompt("Yozuvni bekor qilish sababi (kamida 3 belgi):");
    if (reason === null) return;
    if (reason.trim().length < 3) {
      setError("Bekor qilish sababi kamida 3 belgidan iborat bo'lsin");
      return;
    }
    try {
      await api(`/finance/transactions/${t.id}/void`, {
        method: "POST",
        body: { reason: reason.trim() },
      });
      reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <div className="min-h-screen">
      <AppHeader />

      <main className="mx-auto max-w-5xl px-4 pb-16 pt-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-ink-soft">Hisoblar va pul harakati</p>
            <h1 className="font-display text-4xl font-bold leading-none tracking-tight">Kassa</h1>
          </div>
          <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto">
            <button onClick={() => setModal("EXPENSE")} className="btn btn-primary px-2 sm:px-4">
              Chiqim
            </button>
            <button onClick={() => setModal("INCOME")} className="btn btn-quiet px-2 sm:px-4">
              Kirim
            </button>
            <button onClick={() => setModal("TRANSFER")} className="btn btn-quiet px-2 sm:px-4">
              O'tkazma
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-miss-wash p-3 text-sm text-miss-ink">{error}</div>
        )}

        <p className="mb-4 font-display text-2xl font-semibold leading-snug tracking-tight sm:text-3xl">
          Hozir jami {formatMoney(totalMoney)} bor.
        </p>

        <div className="mb-8 grid gap-3 sm:grid-cols-3">
          {active.map((a) => (
            <div key={a.id} className="glass rounded-2xl p-4">
              <div className="text-sm text-ink-soft">
                {a.name}
                <span className="ml-1.5 text-xs">({accountTypeLabel[a.type]})</span>
              </div>
              <div
                className={`mt-1 font-display text-2xl font-semibold ${a.balance < 0 ? "text-rec" : ""}`}
              >
                {formatMoney(a.balance)}
              </div>
            </div>
          ))}
        </div>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-semibold tracking-tight">Pul harakati</h2>
          <MonthSwitch
            label={monthTitle(month)}
            onPrev={() => setMonth(addMonths(month, -1))}
            onNext={() => setMonth(addMonths(month, 1))}
            onNow={() => setMonth(currentMonth)}
          />
        </div>

        <p className="mb-3 text-sm text-ink-soft">
          Shu oyda kirim {formatMoney(totals.income)}, chiqim {formatMoney(totals.expense)}.
        </p>

        {txns.length === 0 ? (
          <div className="glass rounded-2xl p-8 text-center text-sm text-ink-soft">
            Bu oyda pul harakati yo'q.
          </div>
        ) : (
          <ul className="glass divide-y divide-line overflow-hidden rounded-2xl">
            {txns.map((t) => {
              const voided = t.voidedAt !== null;
              return (
                <li
                  key={t.id}
                  className={`flex items-start justify-between gap-3 px-4 py-3.5 ${voided ? "text-ink-soft" : ""}`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${typeChip[t.type]}`}
                      >
                        {typeLabel[t.type]}
                      </span>
                      <span className={`font-medium ${voided ? "line-through" : ""}`}>
                        {t.type === "TRANSFER"
                          ? `${t.account.name} → ${t.toAccount?.name ?? ""}`
                          : (t.category?.name ?? "Kategoriyasiz")}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-ink-soft">
                      {formatDateTime(t.occurredAt)}
                      {t.type !== "TRANSFER" && `, ${t.account.name}`}
                      {t.counterparty && `, ${t.counterparty}`}
                      {t.note && `, ${t.note}`}
                      {t.paymentId !== null && ", mijoz to'lovidan"}
                    </div>
                    {voided && (
                      <div className="mt-0.5 text-xs">Bekor qilingan: {t.voidReason}</div>
                    )}
                  </div>

                  <div className="shrink-0 text-right">
                    <div
                      className={`font-medium ${voided ? "line-through" : ""} ${
                        !voided && t.type === "INCOME" ? "text-ok-ink" : ""
                      } ${!voided && t.type === "EXPENSE" ? "text-rec" : ""}`}
                    >
                      {t.type === "INCOME" ? "+" : t.type === "EXPENSE" ? "−" : ""}
                      {formatMoney(t.amount)}
                    </div>
                    {!voided && t.paymentId === null && (
                      <button
                        onClick={() => void voidTxn(t)}
                        className="mt-0.5 text-xs text-rec underline"
                      >
                        Bekor qilish
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-2 text-xs text-ink-soft">
          Yozuvlar o'chirilmaydi, faqat sabab bilan bekor qilinadi. Mijoz to'lovlari bron oynasidan
          bekor qilinadi.
        </p>
      </main>

      {modal && (
        <TransactionModal
          kind={modal}
          accounts={accounts}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            reload();
          }}
        />
      )}
    </div>
  );
}
