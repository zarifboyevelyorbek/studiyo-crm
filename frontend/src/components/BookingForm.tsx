import { useEffect, useMemo, useState } from "react";
import { api, ApiError, errorMessage } from "../api";
import { formatMoney, minutesToTime, timeToMinutes, toIso } from "../time";
import type { Client, Service } from "../types";
import Modal from "./Modal";

interface Props {
  defaultDate: string;
  onClose: () => void;
  onCreated: () => void;
}

const heading = "mb-2 text-sm font-semibold";
const caption = "mb-1 block text-xs text-ink-soft";

export default function BookingForm({ defaultDate, onClose, onCreated }: Props) {
  const [client, setClient] = useState<Client | null>(null);
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<Client[]>([]);
  const [newClient, setNewClient] = useState({ firstName: "", lastName: "", phone: "" });

  const [date, setDate] = useState(defaultDate);
  const [start, setStart] = useState("10:00");
  const [end, setEnd] = useState("11:00");

  const [services, setServices] = useState<Service[]>([]);
  const [servicesLoaded, setServicesLoaded] = useState(false);
  const [selected, setSelected] = useState<Record<number, number>>({});
  const [quickSvc, setQuickSvc] = useState({ name: "", pricingType: "HOURLY", price: "" });
  const [addingSvc, setAddingSvc] = useState(false);
  const [discount, setDiscount] = useState("");
  const [note, setNote] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState("");

  useEffect(() => {
    api<Service[]>("/services")
      .then((list) => setServices(list.filter((s) => s.isActive)))
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setServicesLoaded(true));
  }, []);

  async function createQuickService() {
    setError("");
    const price = Math.floor(Number(quickSvc.price));
    if (!quickSvc.name.trim() || quickSvc.price === "" || Number.isNaN(price) || price < 0) {
      setError("Xizmat nomi va narxini to'g'ri kiriting");
      return;
    }
    setAddingSvc(true);
    try {
      const created = await api<Service>("/services", {
        method: "POST",
        body: {
          name: quickSvc.name.trim(),
          pricingType: quickSvc.pricingType,
          price,
        },
      });
      setServices((cur) => [...cur, created]);
      setSelected((cur) => ({ ...cur, [created.id]: 1 }));
      setQuickSvc({ name: "", pricingType: "HOURLY", price: "" });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setAddingSvc(false);
    }
  }

  // Mijozni qidirish (yozishni to'xtatgandan keyin)
  useEffect(() => {
    if (client || mode !== "existing") return;
    const t = setTimeout(() => {
      api<Client[]>(`/clients?search=${encodeURIComponent(search)}`)
        .then(setFound)
        .catch(() => setFound([]));
    }, 250);
    return () => clearTimeout(t);
  }, [search, client, mode]);

  const startMin = timeToMinutes(start);
  const endMin = timeToMinutes(end);
  const timeOk = !Number.isNaN(startMin) && !Number.isNaN(endMin) && endMin > startMin;
  // Backend bilan bir xil: soatbay xizmat uchun soat yuqoriga yaxlitlanadi
  const hours = timeOk ? Math.max(1, Math.ceil((endMin - startMin) / 60)) : 0;

  const lines = useMemo(
    () =>
      services
        .filter((s) => selected[s.id] !== undefined)
        .map((s) => {
          const quantity = s.pricingType === "HOURLY" ? hours : selected[s.id];
          return { service: s, quantity, lineTotal: quantity * s.price };
        }),
    [services, selected, hours],
  );
  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const discountNum = Math.max(0, Math.floor(Number(discount) || 0));
  const total = Math.max(0, subtotal - discountNum);

  function toggle(id: number) {
    setSelected((cur) => {
      const next = { ...cur };
      if (next[id] !== undefined) delete next[id];
      else next[id] = 1;
      return next;
    });
  }

  function setQty(id: number, v: string) {
    const n = Math.max(1, Math.floor(Number(v) || 1));
    setSelected((cur) => ({ ...cur, [id]: n }));
  }

  function setDuration(h: number) {
    if (Number.isNaN(startMin)) return;
    setEnd(minutesToTime(Math.min(startMin + h * 60, 23 * 60 + 59)));
  }

  function validate(): string | null {
    if (!client) {
      if (mode === "existing") return "Mijozni tanlang yoki yangi mijoz qo'shing";
      const n = newClient;
      if (!n.firstName.trim() || !n.lastName.trim() || !n.phone.trim()) {
        return "Yangi mijozning ismi, familiyasi va telefonini kiriting";
      }
    }
    if (!timeOk) return "Tugash vaqti boshlanishdan keyin bo'lishi kerak";
    if (lines.length === 0) return "Kamida bitta xizmatni tanlang";
    if (discountNum > subtotal) return "Chegirma jami summadan katta bo'lishi mumkin emas";
    return null;
  }

  async function submit(allowOverlap: boolean) {
    setError("");
    setConflict("");
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }

    setBusy(true);
    try {
      let clientId = client?.id;
      if (!clientId) {
        const created = await api<Client>("/clients", {
          method: "POST",
          body: {
            firstName: newClient.firstName.trim(),
            lastName: newClient.lastName.trim(),
            phone: newClient.phone.trim(),
          },
        });
        clientId = created.id;
        setClient(created); // bron saqlanmasa, qayta urinishda dublikat bo'lmasin
      }

      await api("/bookings", {
        method: "POST",
        body: {
          clientId,
          startAt: toIso(date, start),
          endAt: toIso(date, end),
          items: lines.map((l) => ({
            serviceId: l.service.id,
            ...(l.service.pricingType === "FIXED" ? { quantity: l.quantity } : {}),
          })),
          discount: discountNum,
          allowOverlap,
          note: note.trim() || undefined,
        },
      });
      onCreated();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && !allowOverlap) {
        setConflict(err.message);
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }

  const footer = (
    <>
      {conflict && (
        <div className="mb-3 rounded-lg border border-pending bg-pending-wash p-3 text-sm text-pending-ink">
          <p className="font-medium">{conflict}</p>
          <p className="mb-2 mt-0.5">
            Boshqa vaqtni tanlang yoki admin sifatida bir vaqtga 2-mijozni qo'shing.
          </p>
          <button
            disabled={busy}
            onClick={() => void submit(true)}
            className="btn h-9 bg-pending-ink px-3 text-sm text-white"
          >
            Baribir qo'shish (2-mijoz)
          </button>
        </div>
      )}
      {error && (
        <div className="mb-3 rounded-lg bg-miss-wash p-3 text-sm text-miss-ink">{error}</div>
      )}
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-xs text-ink-soft">Jami</div>
          <div className="font-display text-2xl font-semibold leading-none">
            {formatMoney(total)}
          </div>
        </div>
        <button disabled={busy} onClick={() => void submit(false)} className="btn btn-primary px-6">
          {busy ? "Saqlanmoqda..." : "Bronni saqlash"}
        </button>
      </div>
    </>
  );

  return (
    <Modal title="Yangi bron" onClose={onClose} footer={footer}>
      {/* Mijoz */}
      <section className="mb-5">
        <h3 className={heading}>Mijoz</h3>
        {client ? (
          <div className="flex items-center justify-between rounded-lg border border-ok bg-ok-wash px-3 py-2.5 text-sm text-ok-ink">
            <span className="font-medium">
              {client.firstName} {client.lastName}, {client.phone}
            </span>
            <button className="underline" onClick={() => setClient(null)}>
              O'zgartirish
            </button>
          </div>
        ) : (
          <>
            <div className="mb-2 inline-flex rounded-lg bg-console p-1 text-sm">
              {(["existing", "new"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`rounded-md px-3 py-1.5 font-medium ${
                    mode === m ? "bg-white shadow-sm" : "text-ink-soft"
                  }`}
                >
                  {m === "existing" ? "Mavjud mijoz" : "Yangi mijoz"}
                </button>
              ))}
            </div>

            {mode === "existing" ? (
              <>
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Ism, familiya yoki telefon"
                  className="field"
                />
                <div className="mt-2 max-h-40 overflow-y-auto rounded-lg border border-line">
                  {found.length === 0 && (
                    <p className="p-3 text-sm text-ink-soft">Mijoz topilmadi</p>
                  )}
                  {found.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setClient(c)}
                      className="block w-full border-b border-line px-3 py-2 text-left text-sm last:border-b-0 hover:bg-panel"
                    >
                      <span className="font-medium">
                        {c.firstName} {c.lastName}
                      </span>
                      <span className="ml-2 text-ink-soft">{c.phone}</span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={newClient.firstName}
                  onChange={(e) => setNewClient({ ...newClient, firstName: e.target.value })}
                  placeholder="Ism"
                  className="field"
                />
                <input
                  value={newClient.lastName}
                  onChange={(e) => setNewClient({ ...newClient, lastName: e.target.value })}
                  placeholder="Familiya"
                  className="field"
                />
                <input
                  value={newClient.phone}
                  onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })}
                  placeholder="Telefon: 90 123 45 67"
                  inputMode="tel"
                  className="field col-span-2"
                />
              </div>
            )}
          </>
        )}
      </section>

      {/* Vaqt */}
      <section className="mb-5">
        <h3 className={heading}>Vaqt</h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1.4fr_1fr_1fr]">
          <div className="col-span-2 sm:col-span-1">
            <label className={caption}>Sana</label>
            <input
              type="date"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className="field"
            />
          </div>
          <div>
            <label className={caption}>Boshlanishi</label>
            <input type="time" value={start} onChange={(e) => setStart(e.target.value)} className="field" />
          </div>
          <div>
            <label className={caption}>Tugashi</label>
            <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className="field" />
          </div>
        </div>
        <div className="mt-2 flex gap-2">
          {[1, 2, 3].map((h) => (
            <button key={h} onClick={() => setDuration(h)} className="btn btn-quiet h-8 px-3 text-xs">
              {h} soat
            </button>
          ))}
        </div>
      </section>

      {/* Xizmatlar */}
      <section className="mb-5">
        <h3 className={heading}>Xizmatlar</h3>
        {!servicesLoaded ? (
          <p className="text-sm text-ink-soft">Xizmatlar yuklanmoqda...</p>
        ) : services.length === 0 ? (
          <div className="rounded-xl border border-line bg-white/70 p-3">
            <p className="mb-2.5 text-sm text-ink-soft">
              Hali faol xizmat yo&apos;q. Shu yerning o&apos;zida qo&apos;shing:
            </p>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={quickSvc.name}
                onChange={(e) => setQuickSvc({ ...quickSvc, name: e.target.value })}
                placeholder="Xizmat nomi (masalan: Ovoz yozish)"
                className="field col-span-2"
              />
              <select
                value={quickSvc.pricingType}
                onChange={(e) => setQuickSvc({ ...quickSvc, pricingType: e.target.value })}
                className="field"
              >
                <option value="HOURLY">Soatiga</option>
                <option value="FIXED">Bir martalik</option>
              </select>
              <input
                type="number"
                min={0}
                value={quickSvc.price}
                onChange={(e) => setQuickSvc({ ...quickSvc, price: e.target.value })}
                placeholder="Narxi (so'm)"
                className="field"
              />
              <button
                type="button"
                disabled={addingSvc}
                onClick={() => void createQuickService()}
                className="btn btn-quiet col-span-2 h-10"
              >
                {addingSvc ? "Qo'shilmoqda..." : "+ Xizmat qo'shish"}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
          {services.map((s) => {
            const checked = selected[s.id] !== undefined;
            return (
              <label
                key={s.id}
                className={`flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-sm ${
                  checked ? "border-accent bg-accent/5" : "border-line bg-white"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(s.id)}
                    className="size-4 shrink-0 accent-accent"
                  />
                  <span className="truncate font-medium">{s.name}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2 text-ink-soft">
                  {s.pricingType === "FIXED" && checked && (
                    <input
                      type="number"
                      min={1}
                      value={selected[s.id]}
                      onChange={(e) => setQty(s.id, e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      className="h-7 w-14 rounded border border-line px-1.5 text-center text-ink"
                    />
                  )}
                  {formatMoney(s.price)}
                  {s.pricingType === "HOURLY" ? " / soat" : ""}
                </span>
              </label>
            );
          })}
          </div>
        )}
      </section>

      {/* Chegirma va izoh */}
      <section className="mb-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div>
          <label className={caption}>Chegirma (so'm)</label>
          <input
            type="number"
            min={0}
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
            className="field"
          />
        </div>
        <div>
          <label className={caption}>Izoh</label>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            className="field"
          />
        </div>
      </section>

      {/* Narx hisobi */}
      <section className="rounded-xl bg-panel p-4 text-sm">
        {lines.length === 0 ? (
          <p className="text-ink-soft">Xizmatni tanlang, narx shu yerda hisoblanadi.</p>
        ) : (
          <>
            {lines.map((l) => (
              <div key={l.service.id} className="flex justify-between py-0.5">
                <span>
                  {l.service.name}
                  <span className="text-ink-soft">
                    {" "}
                    {l.service.pricingType === "HOURLY" ? `${l.quantity} soat` : `${l.quantity} ta`}
                  </span>
                </span>
                <span>{formatMoney(l.lineTotal)}</span>
              </div>
            ))}
            {discountNum > 0 && (
              <div className="flex justify-between py-0.5 text-ink-soft">
                <span>Chegirma</span>
                <span>−{formatMoney(discountNum)}</span>
              </div>
            )}
          </>
        )}
      </section>
    </Modal>
  );
}
