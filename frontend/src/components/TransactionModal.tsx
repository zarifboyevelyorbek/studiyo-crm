import { useEffect, useState } from "react";
import { api, errorMessage } from "../api";
import { formatMoney, tashkentToday } from "../time";
import type { Account, Category } from "../types";
import Modal from "./Modal";

type Kind = "INCOME" | "EXPENSE" | "TRANSFER";

const titles: Record<Kind, string> = {
  EXPENSE: "Chiqim qo'shish",
  INCOME: "Kirim qo'shish",
  TRANSFER: "Hisoblar orasida o'tkazma",
};
const caption = "mb-1 block text-xs text-ink-soft";

interface Props {
  kind: Kind;
  accounts: Account[];
  onClose: () => void;
  onSaved: () => void;
}

export default function TransactionModal({ kind, accounts, onClose, onSaved }: Props) {
  const active = accounts.filter((a) => a.isActive);
  const [categories, setCategories] = useState<Category[]>([]);
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState<number>(active[0]?.id ?? 0);
  const [toAccountId, setToAccountId] = useState<number>(active[1]?.id ?? 0);
  const [categoryId, setCategoryId] = useState<number>(0);
  const [date, setDate] = useState(tashkentToday());
  const [counterparty, setCounterparty] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (kind === "TRANSFER") return;
    api<Category[]>(`/finance/categories?kind=${kind}`)
      .then((list) => {
        setCategories(list);
        setCategoryId(list[0]?.id ?? 0);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [kind]);

  const value = Math.floor(Number(amount)) || 0;
  const source = active.find((a) => a.id === accountId);
  const notEnough = kind !== "INCOME" && source !== undefined && value > source.balance;

  async function submit() {
    setError("");
    if (value <= 0) return setError("Summani kiriting");
    if (!accountId) return setError("Hisobni tanlang");
    if (kind === "TRANSFER") {
      if (!toAccountId || toAccountId === accountId) return setError("Boshqa hisobni tanlang");
    } else if (!categoryId) {
      return setError("Kategoriyani tanlang");
    }

    setBusy(true);
    try {
      await api("/finance/transactions", {
        method: "POST",
        body: {
          type: kind,
          amount: value,
          accountId,
          toAccountId: kind === "TRANSFER" ? toAccountId : undefined,
          categoryId: kind === "TRANSFER" ? undefined : categoryId,
          // Bugun bo'lsa, server hozirgi vaqtni qo'yadi
          occurredAt: date === tashkentToday() ? undefined : `${date}T12:00:00+05:00`,
          counterparty: counterparty.trim() || undefined,
          note: note.trim() || undefined,
        },
      });
      onSaved();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const footer = (
    <>
      {error && (
        <div className="mb-3 rounded-lg bg-miss-wash p-3 text-sm text-miss-ink">{error}</div>
      )}
      <button disabled={busy} onClick={() => void submit()} className="btn btn-primary h-11 w-full">
        {busy ? "Saqlanmoqda..." : "Saqlash"}
      </button>
    </>
  );

  return (
    <Modal title={titles[kind]} onClose={onClose} footer={footer}>
      <label className={caption}>Summa (so'm)</label>
      <input
        type="number"
        min={1}
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        autoFocus
        className="field mb-4 h-12 font-display text-lg font-semibold"
      />

      <div className={kind === "TRANSFER" ? "mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2" : "mb-4"}>
        <div>
          <label className={caption}>
            {kind === "TRANSFER" ? "Qaysi hisobdan" : kind === "EXPENSE" ? "Qaysi hisobdan chiqdi" : "Qaysi hisobga tushdi"}
          </label>
          <select
            value={accountId}
            onChange={(e) => setAccountId(Number(e.target.value))}
            className="field"
          >
            {active.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({formatMoney(a.balance)})
              </option>
            ))}
          </select>
        </div>
        {kind === "TRANSFER" && (
          <div>
            <label className={caption}>Qaysi hisobga</label>
            <select
              value={toAccountId}
              onChange={(e) => setToAccountId(Number(e.target.value))}
              className="field"
            >
              {active.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatMoney(a.balance)})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {notEnough && (
        <p className="-mt-2 mb-4 rounded-lg bg-pending-wash p-2.5 text-sm text-pending-ink">
          Bu hisobda hozir {formatMoney(source.balance)} bor, kiritilgan summa undan katta. Boshlang'ich
          qoldiq Sozlamalarda to'g'ri kiritilganini tekshiring.
        </p>
      )}

      {kind !== "TRANSFER" && (
        <div className="mb-4">
          <label className={caption}>Kategoriya</label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(Number(e.target.value))}
            className="field"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div>
          <label className={caption}>Sana</label>
          <input
            type="date"
            value={date}
            max={tashkentToday()}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="field"
          />
        </div>
        {kind !== "TRANSFER" && (
          <div>
            <label className={caption}>{kind === "EXPENSE" ? "Kimga / qayerga" : "Kimdan"}</label>
            <input
              value={counterparty}
              onChange={(e) => setCounterparty(e.target.value)}
              maxLength={120}
              className="field"
            />
          </div>
        )}
      </div>

      <label className={caption}>Izoh</label>
      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className="field" />
    </Modal>
  );
}
