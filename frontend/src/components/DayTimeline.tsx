import { useEffect, useMemo, useRef, useState } from "react";
import { formatTime, minutesOfDay, tashkentToday } from "../time";
import type { BookingListItem } from "../types";
import { tone } from "../ui";
import Waveform from "./Waveform";

const HOUR_PX = 84; // bir soatning balandligi
const LABEL_W = 52;
const MIN_START = 8;
const MIN_END = 22;
const pad = (n: number) => String(n).padStart(2, "0");

interface Item {
  b: BookingListItem;
  s: number; // boshlanish (daqiqa)
  e: number; // tugash (daqiqa)
}
interface Placed extends Item {
  col: number;
  cols: number;
}

// Ustma-ust tushgan bronlarni yonma-yon ustunlarga joylaydi
function layoutDay(items: Item[]): Placed[] {
  const sorted = [...items].sort((x, y) => x.s - y.s || x.e - y.e);
  const out: Placed[] = [];
  let cluster: Placed[] = [];
  let colEnds: number[] = [];
  let clusterEnd = -1;

  const flush = () => {
    const cols = Math.max(1, colEnds.length);
    cluster.forEach((c) => (c.cols = cols));
    out.push(...cluster);
    cluster = [];
    colEnds = [];
    clusterEnd = -1;
  };

  for (const it of sorted) {
    if (cluster.length > 0 && it.s >= clusterEnd) flush();
    let col = colEnds.findIndex((end) => end <= it.s);
    if (col === -1) {
      col = colEnds.length;
      colEnds.push(it.e);
    } else {
      colEnds[col] = it.e;
    }
    cluster.push({ ...it, col, cols: 1 });
    clusterEnd = Math.max(clusterEnd, it.e);
  }
  flush();
  return out;
}

interface Props {
  date: string;
  bookings: BookingListItem[];
  onOpen: (id: number) => void;
  onCreate?: () => void;
}

export default function DayTimeline({ date, bookings, onOpen, onCreate }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const scrolledFor = useRef("");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const items = useMemo<Item[]>(
    () =>
      bookings.map((b) => {
        const s = minutesOfDay(b.startAt);
        let e = minutesOfDay(b.endAt);
        if (e <= s) e = 24 * 60;
        return { b, s, e };
      }),
    [bookings],
  );
  const placed = useMemo(() => layoutDay(items), [items]);

  // Odatda 08:00 dan 22:00 gacha; bron undan tashqarida bo'lsa, oraliq kengayadi
  const startHour = Math.min(MIN_START, ...items.map((i) => Math.floor(i.s / 60)));
  const endHour = Math.min(24, Math.max(MIN_END, ...items.map((i) => Math.ceil(i.e / 60))));
  const startMin = startHour * 60;
  const total = (endHour - startHour) * HOUR_PX;
  const yOf = (min: number) => ((min - startMin) / 60) * HOUR_PX;

  const isToday = date === tashkentToday();
  const nowMin = minutesOfDay(now.toISOString());
  const showNow = isToday && nowMin >= startMin && nowMin <= endHour * 60;

  // Kun almashganda yoki bronlar yuklanganda kerakli joyga siljitish
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const key = `${date}:${items.length > 0}`;
    if (scrolledFor.current === key) return;
    scrolledFor.current = key;

    let target = 0;
    if (showNow) target = yOf(nowMin) - 140;
    else if (items.length > 0) target = yOf(Math.min(...items.map((i) => i.s))) - 24;
    el.scrollTo({ top: Math.max(0, target) });
  }, [date, items, showNow, nowMin, startMin]);

  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);

  return (
    <div
      ref={scroller}
      className="scroll-soft glass max-h-[65dvh] overflow-y-auto rounded-3xl p-3 sm:max-h-[70vh] sm:p-4"
    >
      <div className="relative" style={{ height: total }}>
        {/* Soat chiziqlari */}
        {hours.map((h) => (
          <div
            key={h}
            className="absolute inset-x-0"
            style={{ top: (h - startHour) * HOUR_PX }}
          >
            <span className="absolute -top-2.5 left-0 w-12 text-xs text-ink-soft">{pad(h)}:00</span>
            <div className="absolute right-0 border-t border-ink/10" style={{ left: LABEL_W }} />
            <div
              className="absolute right-0 border-t border-dashed border-ink/[0.06]"
              style={{ left: LABEL_W, top: HOUR_PX / 2 }}
            />
          </div>
        ))}

        {/* Bron oynalari */}
        <div className="absolute inset-y-0 right-0" style={{ left: LABEL_W + 8 }}>
          {items.length === 0 && (
            <div className="glass-card absolute inset-x-0 top-3 rounded-2xl p-5 text-center">
              <p className="font-medium">Bu kunga bron yo'q</p>
              {onCreate && (
                <button onClick={onCreate} className="btn btn-primary mt-3 h-9 text-sm">
                  Bron qo'shish
                </button>
              )}
            </div>
          )}

          {placed.map(({ b, s, e, col, cols }) => {
            const top = yOf(s) + 2;
            const height = Math.max(((e - s) / 60) * HOUR_PX - 4, 52);
            return (
              <button
                key={b.id}
                onClick={() => onOpen(b.id)}
                className={`glass-card absolute overflow-hidden rounded-2xl border-l-4 px-3.5 py-2.5 text-left transition hover:-translate-y-0.5 hover:shadow-xl ${tone[b.status].clip}`}
                style={{
                  top,
                  height,
                  left: `calc(${(col * 100) / cols}% + 2px)`,
                  width: `calc(${100 / cols}% - 4px)`,
                }}
              >
                {height >= 64 && (
                  <Waveform
                    seed={b.id}
                    bars={40}
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-8 w-full text-ink opacity-[0.07]"
                  />
                )}
                <span className="relative flex items-start justify-between gap-2">
                  <span className="truncate font-display text-[15px] font-semibold leading-tight">
                    {b.client.firstName} {b.client.lastName}
                  </span>
                  <span
                    className={`mt-1 size-2.5 shrink-0 rounded-full ring-2 ring-white/70 ${tone[b.status].dot}`}
                  />
                </span>
                <span className="relative mt-0.5 block text-sm font-medium text-ink/80">
                  {formatTime(b.startAt)}–{formatTime(b.endAt)}
                </span>
                {height >= 80 && (
                  <span className="relative mt-0.5 block truncate text-xs text-ink-soft">
                    {b.items.map((i) => i.service.name).join(", ")}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* "Hozir" chizig'i */}
        {showNow && (
          <div
            className="pointer-events-none absolute inset-x-0 z-10 flex -translate-y-1/2 items-center gap-1"
            style={{ top: yOf(nowMin) }}
          >
            <span className="w-12 rounded-full bg-rec px-1.5 py-0.5 text-center text-[10px] font-semibold leading-none text-white">
              {pad(Math.floor(nowMin / 60))}:{pad(nowMin % 60)}
            </span>
            <span className="h-px flex-1 bg-rec" />
          </div>
        )}
      </div>
    </div>
  );
}
