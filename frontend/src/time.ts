// Studiya Toshkent vaqtida ishlaydi (UTC+5, yozgi vaqt yo'q)
const TZ = "Asia/Tashkent";

const WEEKDAYS = [
  "yakshanba", "dushanba", "seshanba", "chorshanba",
  "payshanba", "juma", "shanba",
];
const MONTHS = [
  "yanvar", "fevral", "mart", "aprel", "may", "iyun",
  "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr",
];

const pad = (n: number) => String(n).padStart(2, "0");

const dateFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }); // YYYY-MM-DD

const timeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function tashkentToday(): string {
  return dateFormatter.format(new Date());
}

export function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00+05:00`);
  d.setTime(d.getTime() + days * 86_400_000);
  return dateFormatter.format(d);
}

// Kunning boshi va oxiri (API ga yuborish uchun)
export function dayRange(dateStr: string) {
  return {
    from: `${dateStr}T00:00:00+05:00`,
    to: `${addDays(dateStr, 1)}T00:00:00+05:00`,
  };
}

export function minutesOfDay(iso: string): number {
  const parts = timeFormatter.formatToParts(new Date(iso));
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h * 60 + m;
}

export function formatTime(iso: string): string {
  const m = minutesOfDay(iso);
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

export function formatDateLong(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00+05:00`);
  const [year, month, day] = dateStr.split("-").map(Number);
  return `${day}-${MONTHS[month - 1]}, ${year}, ${WEEKDAYS[d.getUTCDay()]}`;
}

export function formatMoney(n: number): string {
  return `${new Intl.NumberFormat("ru-RU").format(n)} so'm`;
}

// ---- Forma uchun yordamchilar ----

export const toIso = (dateStr: string, time: string) => `${dateStr}T${time}:00+05:00`;

export function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(min: number): string {
  return `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}

export function formatDateTime(iso: string): string {
  const [, month, day] = dateFormatter.format(new Date(iso)).split("-").map(Number);
  return `${day}-${MONTHS[month - 1]}, ${formatTime(iso)}`;
}

export function dayParts(dateStr: string) {
  const [year, month, day] = dateStr.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(`${dateStr}T12:00:00+05:00`).getUTCDay()];
  return { day, month: MONTHS[month - 1], year, weekday };
}

// ---- Oylik hisobotlar uchun ----

export const formatNumber = (n: number) => new Intl.NumberFormat("ru-RU").format(n);

export function tashkentMonth(): string {
  return tashkentToday().slice(0, 7);
}

export function addMonths(monthStr: string, n: number): string {
  const [y, m] = monthStr.split("-").map(Number);
  const idx = y * 12 + (m - 1) + n;
  return `${Math.floor(idx / 12)}-${pad((idx % 12) + 1)}`;
}

export function monthName(m: number): string {
  return MONTHS[m - 1];
}

export function monthTitle(monthStr: string): string {
  const [y, m] = monthStr.split("-").map(Number);
  return `${MONTHS[m - 1]}, ${y}`;
}

export function formatDateFull(iso: string): string {
  const [y, m, d] = dateFormatter.format(new Date(iso)).split("-").map(Number);
  return `${d}-${MONTHS[m - 1]} ${y}`;
}

export const dateOf = (iso: string) => dateFormatter.format(new Date(iso));
