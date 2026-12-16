import { ChevronLeft, ChevronRight } from "./icons";

interface Props {
  label: string;
  onPrev: () => void;
  onNext: () => void;
  onNow?: () => void;
}

export default function MonthSwitch({ label, onPrev, onNext, onNow }: Props) {
  return (
    <div className="glass inline-flex items-center overflow-hidden rounded-lg">
      <button
        aria-label="Oldingi"
        onClick={onPrev}
        className="grid h-10 w-10 place-items-center hover:bg-panel"
      >
        <ChevronLeft />
      </button>
      <button
        onClick={onNow}
        disabled={!onNow}
        className="h-10 min-w-28 border-x border-line px-3 text-center text-sm font-medium enabled:hover:bg-panel"
      >
        {label}
      </button>
      <button
        aria-label="Keyingi"
        onClick={onNext}
        className="grid h-10 w-10 place-items-center hover:bg-panel"
      >
        <ChevronRight />
      </button>
    </div>
  );
}
