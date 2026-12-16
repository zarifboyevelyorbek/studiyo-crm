const TZ = "Asia/Tashkent";

// Sana va vaqtni Toshkent vaqtida chiqaradi: 03.10.2027 va 17:00
function formatParts(date: Date) {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const p = Object.fromEntries(
    formatter.formatToParts(date).map((x) => [x.type, x.value]),
  );
  return { date: `${p.day}.${p.month}.${p.year}`, time: `${p.hour}:${p.minute}` };
}

// Matnlarni shu yerda o'zgartirish mumkin. Eskiz'ga topshirilgan shablon bilan bir xil bo'lsin.
export const templates = {
  confirmation(startAt: Date) {
    const { date, time } = formatParts(startAt);
    return `Assalomu alaykum, hurmatli mijoz! Siz ${date} kuni soat ${time} ga yozildingiz. Sizni ovoz yozish studiyamizda kutamiz.`;
  },
  reminderDay(startAt: Date) {
    const { date, time } = formatParts(startAt);
    return `Eslatma: ${date} kuni soat ${time} da ovoz yozish studiyamizda sizni kutamiz.`;
  },
  reminderHour(startAt: Date) {
    const { time } = formatParts(startAt);
    return `Eslatma: bugun soat ${time} da ovoz yozish studiyamizda sizni kutamiz.`;
  },
  cancellation(startAt: Date) {
    const { date, time } = formatParts(startAt);
    return `Hurmatli mijoz, ${date} kuni soat ${time} ga bo'lgan broningiz bekor qilindi.`;
  },
};

export function rescheduledText(startAt: Date) {
  const { date, time } = formatParts(startAt);
  return `Hurmatli mijoz, broningiz ${date} kuni soat ${time} ga ko'chirildi. Sizni ovoz yozish studiyamizda kutamiz.`;
}
