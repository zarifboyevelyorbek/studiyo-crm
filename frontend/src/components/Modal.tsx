import { useEffect, type ReactNode } from "react";
import { CloseIcon } from "./icons";

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

export default function Modal({ title, onClose, children, footer }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div
      className="fade-in fixed inset-0 z-50 flex items-end justify-center bg-ink/30 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="sheet-in glass-strong flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-ink/20 sm:hidden" />
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5 sm:py-4">
          <h2 className="font-display text-xl font-semibold tracking-tight">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Yopish"
            className="grid size-8 place-items-center rounded-full text-ink-soft hover:bg-console"
          >
            <CloseIcon />
          </button>
        </div>
        <div className="scroll-soft overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="border-t border-line bg-white/50 px-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
