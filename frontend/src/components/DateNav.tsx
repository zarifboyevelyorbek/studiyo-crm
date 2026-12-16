import { addDays, tashkentToday } from "../time";
import { ChevronLeft, ChevronRight } from "./icons";

interface Props {
  date: string;
  onChange: (date: string) => void;
}

export default function DateNav({ date, onChange }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex overflow-hidden rounded-lg glass">
        <button
          aria-label="Oldingi kun"
          onClick={() => onChange(addDays(date, -1))}
          className="grid h-10 w-10 place-items-center hover:bg-panel"
        >
          <ChevronLeft />
        </button>
        <button
          onClick={() => onChange(tashkentToday())}
          className="h-10 border-x border-line px-3 text-sm font-medium hover:bg-panel"
        >
          Bugun
        </button>
        <button
          aria-label="Keyingi kun"
          onClick={() => onChange(addDays(date, 1))}
          className="grid h-10 w-10 place-items-center hover:bg-panel"
        >
          <ChevronRight />
        </button>
      </div>
      <input
        type="date"
        value={date}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className="field min-w-0 flex-1 sm:w-auto sm:flex-none"
        aria-label="Sanani tanlash"
      />
    </div>
  );
}
