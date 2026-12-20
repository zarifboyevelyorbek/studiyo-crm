import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, errorMessage } from "../api";
import AppHeader from "../components/AppHeader";
import Modal from "../components/Modal";
import { formatDateFull, formatMoney } from "../time";
import { sourceLabel, type ClientRow, type ClientsOverview } from "../types";

function NewClientModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    source: "",
    note: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setError("");
    if (!form.firstName.trim() || !form.lastName.trim() || !form.phone.trim()) {
      setError("Ism, familiya va telefonni kiriting");
      return;
    }
    setBusy(true);
    try {
      await api("/clients", {
        method: "POST",
        body: {
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          phone: form.phone.trim(),
          source: form.source || undefined,
          note: form.note.trim() || undefined,
        },
      });
      onCreated();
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
      <button disabled={busy} onClick={() => void submit()} className="btn btn-primary w-full">
        {busy ? "Saqlanmoqda..." : "Mijozni saqlash"}
      </button>
    </>
  );

  return (
    <Modal title="Yangi mijoz" onClose={onClose} footer={footer}>
      <div className="grid grid-cols-2 gap-2">
        <input
          value={form.firstName}
          onChange={(e) => setForm({ ...form, firstName: e.target.value })}
          placeholder="Ism"
          className="field"
        />
        <input
          value={form.lastName}
          onChange={(e) => setForm({ ...form, lastName: e.target.value })}
          placeholder="Familiya"
          className="field"
        />
        <input
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          placeholder="Telefon: 90 123 45 67"
          inputMode="tel"
          className="field col-span-2"
        />
        <select
          value={form.source}
          onChange={(e) => setForm({ ...form, source: e.target.value })}
          className="field col-span-2"
        >
          <option value="">Qayerdan kelgani (ixtiyoriy)</option>
          {Object.entries(sourceLabel).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <input
          value={form.note}
          onChange={(e) => setForm({ ...form, note: e.target.value })}
          placeholder="Izoh (ixtiyoriy)"
          maxLength={500}
          className="field col-span-2"
        />
      </div>
    </Modal>
  );
}

function summaryLine(c: ClientRow): string {
  if (c.visits === 0) {
    return c.upcoming > 0 ? `Hali kelmagan, ${c.upcoming} ta bron kutilmoqda.` : "Hali kelmagan.";
  }
  return `${c.visits} marta kelgan, oxirgisi ${formatDateFull(c.lastVisit as string)}. Jami to'lagan: ${formatMoney(c.totalPaid)}.`;
}

export default function Clients() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [debtOnly, setDebtOnly] = useState(false);
  const [data, setData] = useState<ClientsOverview | null>(null);
  const [error, setError] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (debtOnly) params.set("debtOnly", "true");
      api<ClientsOverview>(`/clients/overview?${params.toString()}`)
        .then((r) => {
          if (!cancelled) {
            setData(r);
            setError("");
          }
        })
        .catch((e) => {
          if (!cancelled) setError(errorMessage(e));
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [search, debtOnly, reloadKey]);

  return (
    <div className="min-h-screen">
      <AppHeader />

      <main className="mx-auto max-w-5xl px-4 pb-16 pt-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-ink-soft">Barcha mijozlar saqlanadi</p>
            <h1 className="font-display text-4xl font-bold leading-none tracking-tight">Mijozlar</h1>
          </div>
          <button onClick={() => setShowNew(true)} className="btn btn-primary w-full sm:w-auto">
            Yangi mijoz
          </button>
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ism, familiya yoki telefon bo'yicha qidirish"
            className="field w-full sm:max-w-md sm:flex-1"
          />
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={debtOnly}
              onChange={(e) => setDebtOnly(e.target.checked)}
              className="size-4 accent-accent"
            />
            Faqat qarzdorlar
          </label>
        </div>

        {data && (
          <p className="mb-4 text-sm text-ink-soft">
            {data.items.length} ta mijoz
            {data.totalDebt > 0 && (
              <>
                . Jami qarz:{" "}
                <span className="font-medium text-rec">{formatMoney(data.totalDebt)}</span>
              </>
            )}
          </p>
        )}

        {error && (
          <div className="mb-4 rounded-lg bg-miss-wash p-3 text-sm text-miss-ink">{error}</div>
        )}

        {data && data.items.length === 0 ? (
          <div className="rounded-2xl glass p-8 text-center text-sm text-ink-soft">
            {search || debtOnly ? "Bunday mijoz topilmadi." : "Hali mijoz qo'shilmagan."}
          </div>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl glass">
            {data?.items.map((c) => (
              <li key={c.id}>
                <button
                  onClick={() => navigate(`/mijozlar/${c.id}`)}
                  className="block w-full px-4 py-3.5 text-left hover:bg-panel"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium">
                          {c.firstName} {c.lastName}
                        </span>
                        {c.telegramConnected && (
                          <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent">
                            Telegram ✓
                          </span>
                        )}
                      </div>
                      <div className="text-sm text-ink-soft">{c.phone}</div>
                    </div>
                    {c.debt > 0 ? (
                      <span className="shrink-0 rounded-full bg-miss-wash px-2.5 py-1 text-xs font-medium text-miss-ink">
                        Qarz: {formatMoney(c.debt)}
                      </span>
                    ) : (
                      <span className="shrink-0 text-xs text-ink-soft">Qarzi yo'q</span>
                    )}
                  </div>
                  <div className="mt-1 text-sm text-ink-soft">{summaryLine(c)}</div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>

      {showNew && (
        <NewClientModal
          onClose={() => setShowNew(false)}
          onCreated={() => {
            setShowNew(false);
            setReloadKey((k) => k + 1);
          }}
        />
      )}
    </div>
  );
}
