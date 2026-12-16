import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../api";
import { formatDateTime, formatMoney, formatTime } from "../time";
import {
  methodLabel,
  paymentLabel,
  smsStatusLabel,
  smsTypeLabel,
  statusLabel,
  type BookingDetail,
  type PaymentMethod,
  type SmsLogItem,
  type Status,
} from "../types";
import { payDot, tone } from "../ui";
import Modal from "./Modal";
import RescheduleModal from "./RescheduleModal";
import { printReceipt } from "../receipt";

interface Props {
  bookingId: number;
  onClose: () => void;
  onChanged: () => void;
}

const receiptNo = (id: number) => String(id).padStart(6, "0");

function nextActions(status: Status): { status: Status; label: string }[] {
  switch (status) {
    case "PENDING":
      return [{ status: "CONFIRMED", label: "Tasdiqlash" }];
    case "CONFIRMED":
      return [
        { status: "COMPLETED", label: "Bajarildi" },
        { status: "NO_SHOW", label: "Kelmadi" },
      ];
    case "NO_SHOW":
    case "CANCELLED":
      return [{ status: "PENDING", label: "Qayta tiklash" }];
    default:
      return [];
  }
}

export default function BookingDetails({ bookingId, onClose, onChanged }: Props) {
  const [b, setB] = useState<BookingDetail | null>(null);
  const [smsLogs, setSmsLogs] = useState<SmsLogItem[]>([]);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [showMove, setShowMove] = useState(false);

  const [showPay, setShowPay] = useState(false);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [isAdvance, setIsAdvance] = useState(false);

  const load = useCallback(async () => {
    try {
      const [detail, sms] = await Promise.all([
        api<BookingDetail>(`/bookings/${bookingId}`),
        api<SmsLogItem[]>(`/bookings/${bookingId}/sms`).catch(() => []),
      ]);
      setB(detail);
      setSmsLogs(sms);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [bookingId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      await action();
      await load();
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (!b) {
    return (
      <Modal title="Bron" onClose={onClose}>
        {error ? (
          <div className="rounded-lg bg-miss-wash p-3 text-sm text-miss-ink">{error}</div>
        ) : (
          <p className="text-sm text-ink-soft">Yuklanmoqda...</p>
        )}
      </Modal>
    );
  }

  if (showMove) {
    return (
      <RescheduleModal
        booking={b}
        onClose={() => setShowMove(false)}
        onDone={() => {
          setShowMove(false);
          void load();
          onChanged();
        }}
      />
    );
  }

  const remaining = b.total - b.paidAmount;
  const canPay = b.status !== "CANCELLED" && remaining > 0;
  const canCancel = b.status === "PENDING" || b.status === "CONFIRMED";

  function openPay() {
    if (!b) return;
    setAmount(String(remaining));
    setIsAdvance(new Date(b.startAt) > new Date());
    setMethod("CASH");
    setError("");
    setShowPay(true);
  }

  function changeStatus(status: Status) {
    if (!b) return;
    void run(async () => {
      await api(`/bookings/${b.id}/status`, { method: "PATCH", body: { status } });
    });
  }

  function cancelBooking() {
    if (!window.confirm("Bronni bekor qilasizmi? Mijozga bekor qilish SMS'i yuboriladi.")) return;
    changeStatus("CANCELLED");
  }

  function pay() {
    if (!b) return;
    const value = Math.floor(Number(amount));
    if (!value || value <= 0) {
      setError("To'lov summasini kiriting");
      return;
    }
    if (value > remaining) {
      setError(`Summa qolgan qarzdan oshmasligi kerak (${formatMoney(remaining)})`);
      return;
    }
    void run(async () => {
      const res = await api<{ receiptNo: string }>(`/bookings/${b.id}/payments`, {
        method: "POST",
        body: { amount: value, method, isAdvance },
      });
      setInfo(`To'lov qabul qilindi. Kvitansiya №${res.receiptNo}`);
      setShowPay(false);
    });
  }

  function voidPayment(paymentId: number) {
    const reason = window.prompt("To'lovni bekor qilish sababi (kamida 3 belgi):");
    if (reason === null) return;
    if (reason.trim().length < 3) {
      setError("Bekor qilish sababi kamida 3 belgidan iborat bo'lsin");
      return;
    }
    void run(async () => {
      await api(`/finance/payments/${paymentId}/void`, {
        method: "POST",
        body: { reason: reason.trim() },
      });
    });
  }

  function retrySms(smsId: number) {
    void run(async () => {
      await api(`/sms/${smsId}/retry`, { method: "POST" });
      setInfo("SMS qayta yuborishga qo'yildi");
    });
  }

  return (
    <Modal title={`Bron №${b.id}`} onClose={onClose}>
      {/* Mijoz va vaqt */}
      <div className="mb-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <Link
              to={`/mijozlar/${b.client.id}`}
              className="block font-display text-2xl font-semibold leading-tight tracking-tight hover:text-accent"
            >
              {b.client.firstName} {b.client.lastName}
            </Link>
            <a href={`tel:${b.client.phone}`} className="text-sm text-accent hover:underline">
              {b.client.phone}
            </a>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${tone[b.status].chip}`}
          >
            {statusLabel[b.status]}
          </span>
        </div>
        <p className="mt-2 text-sm">
          {formatDateTime(b.startAt)} dan {formatTime(b.endAt)} gacha
          {b.allowOverlap && (
            <span className="ml-2 rounded-full bg-console px-2 py-0.5 text-xs text-ink-soft">
              2-mijoz ruxsati
            </span>
          )}
        </p>
        {b.note && <p className="mt-1 text-sm text-ink-soft">Izoh: {b.note}</p>}
      </div>

      {/* Narx */}
      <div className="mb-4 rounded-xl bg-panel p-4 text-sm">
        {b.items.map((i) => (
          <div key={i.id} className="flex justify-between py-0.5">
            <span>
              {i.service.name}
              <span className="text-ink-soft">
                {" "}
                {i.quantity} × {formatMoney(i.unitPrice)}
              </span>
            </span>
            <span>{formatMoney(i.lineTotal)}</span>
          </div>
        ))}
        {b.discount > 0 && (
          <div className="flex justify-between py-0.5 text-ink-soft">
            <span>Chegirma</span>
            <span>−{formatMoney(b.discount)}</span>
          </div>
        )}
        <div className="mt-2 flex items-baseline justify-between border-t border-line pt-2">
          <span className="font-medium">Jami</span>
          <span className="font-display text-2xl font-semibold">{formatMoney(b.total)}</span>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-ink-soft">
            <span className={`size-2 rounded-full ${payDot[b.paymentStatus]}`} />
            {paymentLabel[b.paymentStatus]}
          </span>
          <span>{formatMoney(b.paidAmount)}</span>
        </div>
        {remaining > 0 && b.status !== "CANCELLED" && (
          <div className="mt-1 flex justify-between font-medium text-rec">
            <span>Qolgan</span>
            <span>{formatMoney(remaining)}</span>
          </div>
        )}
      </div>

      {info && (
        <div className="mb-4 rounded-lg bg-ok-wash p-3 text-sm text-ok-ink">{info}</div>
      )}
      {error && (
        <div className="mb-4 rounded-lg bg-miss-wash p-3 text-sm text-miss-ink">{error}</div>
      )}

      {/* To'lov qabul qilish */}
      {showPay ? (
        <div className="mb-4 rounded-xl border border-line p-4">
          <h3 className="mb-3 text-sm font-semibold">To'lov qabul qilish</h3>

          <div className="mb-3 grid grid-cols-3 gap-2">
            {(["CASH", "CARD", "TRANSFER"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMethod(m)}
                className={`rounded-lg border py-2.5 text-sm font-semibold sm:text-base ${
                  method === m
                    ? "border-accent bg-accent/5 text-accent"
                    : "border-line bg-white text-ink"
                }`}
              >
                {methodLabel[m]}
              </button>
            ))}
          </div>

          <input
            type="number"
            min={1}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Summa (so'm)"
            className="field mb-2 h-12 font-display text-lg font-semibold"
          />
          <div className="mb-3 flex gap-2">
            <button
              onClick={() => setAmount(String(remaining))}
              className="btn btn-quiet h-8 px-2.5 text-xs"
            >
              Qolgan summa
            </button>
            <button
              onClick={() => setAmount(String(Math.floor(remaining / 2)))}
              className="btn btn-quiet h-8 px-2.5 text-xs"
            >
              Yarmi
            </button>
          </div>

          <label className="mb-4 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isAdvance}
              onChange={(e) => setIsAdvance(e.target.checked)}
              className="size-4 accent-accent"
            />
            Avans (oldindan to'lov)
          </label>

          <div className="flex gap-2">
            <button disabled={busy} onClick={pay} className="btn btn-primary flex-1">
              {busy ? "Kutilmoqda..." : "To'lovni qabul qilish"}
            </button>
            <button onClick={() => setShowPay(false)} className="btn btn-quiet">
              Bekor
            </button>
          </div>
        </div>
      ) : (
        canPay && (
          <button onClick={openPay} className="btn btn-primary mb-4 h-11 w-full">
            To'lov qabul qilish
          </button>
        )
      )}

      {/* Holatni o'zgartirish */}
      {(nextActions(b.status).length > 0 || canCancel) && (
        <div className="mb-5 flex flex-wrap gap-2">
          {nextActions(b.status).map((a) => (
            <button
              key={a.status}
              disabled={busy}
              onClick={() => changeStatus(a.status)}
              className="btn btn-quiet h-9 px-3 text-sm"
            >
              {a.label}
            </button>
          ))}
          {canCancel && (
            <button
              disabled={busy}
              onClick={() => setShowMove(true)}
              className="btn btn-quiet h-9 px-3 text-sm"
            >
              Ko'chirish
            </button>
          )}
          {canCancel && (
            <button disabled={busy} onClick={cancelBooking} className="btn btn-danger h-9 px-3 text-sm">
              Bronni bekor qilish
            </button>
          )}
        </div>
      )}

      {/* To'lovlar tarixi */}
      <h3 className="mb-2 text-sm font-semibold">To'lovlar</h3>
      {b.payments.length === 0 ? (
        <p className="text-sm text-ink-soft">Hali to'lov qilinmagan.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {b.payments.map((p) => (
            <li key={p.id} className={`px-3 py-2.5 text-sm ${p.voidedAt ? "text-ink-soft" : ""}`}>
              <div className="flex items-center justify-between">
                <span className={p.voidedAt ? "line-through" : "font-medium"}>
                  {formatMoney(p.amount)}, {methodLabel[p.method].toLowerCase()}
                  {p.isAdvance ? ", avans" : ""}
                </span>
                <button
                  onClick={() => {
                    void printReceipt(p.id).catch((e) => setError(errorMessage(e)));
                  }}
                  className="text-xs text-accent underline"
                >
                  №{receiptNo(p.id)}, chop etish
                </button>
              </div>
              <div className="mt-0.5 flex items-center justify-between text-xs text-ink-soft">
                <span>{formatDateTime(p.paidAt)}</span>
                {p.voidedAt ? (
                  <span>Bekor qilingan: {p.voidReason}</span>
                ) : (
                  <button
                    disabled={busy}
                    onClick={() => voidPayment(p.id)}
                    className="text-rec underline disabled:opacity-50"
                  >
                    Bekor qilish
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* SMS xabarnomalar */}
      {smsLogs.length > 0 && (
        <div className="mt-5">
          <h3 className="mb-2 text-sm font-semibold">SMS xabarnomalar</h3>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {smsLogs.map((s) => (
              <li key={s.id} className="px-3 py-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{smsTypeLabel[s.type]}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-medium ${
                      s.status === "SENT"
                        ? "bg-ok-wash text-ok-ink"
                        : s.status === "FAILED"
                          ? "bg-miss-wash text-miss-ink"
                          : "bg-pending-wash text-pending-ink"
                    }`}
                  >
                    {smsStatusLabel[s.status]}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-2 text-ink-soft">
                  <span>
                    {s.sentAt
                      ? `Yuborildi: ${formatDateTime(s.sentAt)}`
                      : `Reja: ${formatDateTime(s.scheduledAt)}`}
                  </span>
                  {s.status !== "SENT" && (
                    <button
                      disabled={busy}
                      onClick={() => retrySms(s.id)}
                      className="text-accent underline disabled:opacity-50"
                    >
                      Qayta yuborish
                    </button>
                  )}
                </div>
                {s.error && <p className="mt-1 text-miss-ink">{s.error}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  );
}
