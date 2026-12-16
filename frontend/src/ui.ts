import type { PaymentStatus, Status } from "./types";

// Bron holatlari: oyna kartochka tusi, LED nuqta va yorliq
export const tone: Record<Status, { clip: string; dot: string; chip: string }> = {
  PENDING: {
    clip: "bg-pending/25 border-l-pending",
    dot: "bg-pending",
    chip: "bg-pending-wash text-pending-ink",
  },
  CONFIRMED: {
    clip: "bg-ok/25 border-l-ok",
    dot: "bg-ok",
    chip: "bg-ok-wash text-ok-ink",
  },
  COMPLETED: {
    clip: "bg-done/25 border-l-done",
    dot: "bg-done",
    chip: "bg-done-wash text-done-ink",
  },
  NO_SHOW: {
    clip: "bg-miss/25 border-l-miss",
    dot: "bg-miss",
    chip: "bg-miss-wash text-miss-ink",
  },
  CANCELLED: {
    clip: "bg-white/30 border-l-line",
    dot: "bg-line",
    chip: "bg-console text-ink-soft",
  },
};

export const payDot: Record<PaymentStatus, string> = {
  UNPAID: "bg-rec",
  PARTIAL: "bg-pending",
  PAID: "bg-ok",
};
