import { useState } from "react";
import { api, ApiError, errorMessage } from "../api";
import { dateOf, formatDateTime, formatTime, timeToMinutes, toIso } from "../time";
import type { BookingDetail } from "../types";
import Modal from "./Modal";

const caption = "mb-1 block text-xs text-ink-soft";

interface Props {
  booking: BookingDetail;
  onClose: () => void;
  onDone: () => void;
}

export default function RescheduleModal({ booking, onClose, onDone }: Props) {
  const [date, setDate] = useState(dateOf(booking.startAt));
  const [start, setStart] = useState(formatTime(booking.startAt));
  const [end, setEnd] = useState(formatTime(booking.endAt));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState("");

  const startMin = timeToMinutes(start);
  const endMin = timeToMinutes(end);
  const timeOk = !Number.isNaN(startMin) && !Number.isNaN(endMin) && endMin > startMin;

  async function submit(allowOverlap: boolean) {
    setError("");
    setConflict("");
    if (!timeOk) {
      setError("Tugash vaqti boshlanishdan keyin bo'lishi kerak");
      return;
    }
    setBusy(true);
    try {
      await api(`/bookings/${booking.id}`, {
        method: "PATCH",
        body: { startAt: toIso(date, start), endAt: toIso(date, end), allowOverlap },
      });
      onDone();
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
            Baribir ko'chirish (2-mijoz)
          </button>
        </div>
      )}
      {error && (
        <div className="mb-3 rounded-lg bg-miss-wash p-3 text-sm text-miss-ink">{error}</div>
      )}
      <div className="flex gap-2">
        <button disabled={busy} onClick={() => void submit(false)} className="btn btn-primary h-11 flex-1">
          {busy ? "Saqlanmoqda..." : "Ko'chirish"}
        </button>
        <button onClick={onClose} className="btn btn-quiet h-11">
          Orqaga
        </button>
      </div>
    </>
  );

  return (
    <Modal title="Bronni ko'chirish" onClose={onClose} footer={footer}>
      <p className="mb-4 text-sm">
        <span className="font-medium">
          {booking.client.firstName} {booking.client.lastName}
        </span>
        <span className="text-ink-soft">
          . Hozirgi vaqt: {formatDateTime(booking.startAt)} dan {formatTime(booking.endAt)} gacha.
        </span>
      </p>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div className="col-span-2 sm:col-span-1">
          <label className={caption}>Yangi sana</label>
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

      <p className="mt-4 rounded-lg bg-panel p-3 text-sm text-ink-soft">
        Mijozga ko'chirish haqida SMS yuboriladi va eslatmalar yangi vaqtga qarab yangilanadi. Soatbay
        xizmat narxi yangi davomiylikka qarab qayta hisoblanadi.
      </p>
    </Modal>
  );
}
