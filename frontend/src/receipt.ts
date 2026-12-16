import { api } from "./api";
import { STUDIO } from "./config";
import { dateOf, formatMoney, formatTime } from "./time";
import { methodLabel, type PaymentMethod } from "./types";

interface Receipt {
  receiptNo: string;
  voided: boolean;
  paidAt: string;
  method: PaymentMethod;
  isAdvance: boolean;
  amount: number;
  client: { firstName: string; lastName: string; phone: string };
  booking: {
    id: number;
    startAt: string;
    endAt: string;
    total: number;
    paidAmount: number;
    remaining: number;
  };
  items: { name: string; quantity: number; unitPrice: number; lineTotal: number }[];
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => {
    const map: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return map[c];
  });

const niceDate = (iso: string) => {
  const [y, m, d] = dateOf(iso).split("-");
  return `${d}.${m}.${y}`;
};

// Kvitansiyani yangi oynada ochib, chop etish oynasini chiqaradi
export async function printReceipt(paymentId: number) {
  const r = await api<Receipt>(`/finance/payments/${paymentId}/receipt`);

  const rows = r.items
    .map(
      (i) => `<tr>
        <td>${esc(i.name)}<br><span class="muted">${i.quantity} × ${formatMoney(i.unitPrice)}</span></td>
        <td class="r">${formatMoney(i.lineTotal)}</td>
      </tr>`,
    )
    .join("");

  const html = `<!doctype html>
<html lang="uz"><head><meta charset="utf-8">
<title>Kvitansiya №${r.receiptNo}</title>
<style>
  @page { size: 80mm auto; margin: 4mm; }
  body { font: 13px/1.45 system-ui, Arial, sans-serif; margin: 0; padding: 12px; color: #111; }
  .c { text-align: center; }
  h1 { font-size: 16px; margin: 0 0 2px; }
  .muted { color: #555; }
  hr { border: 0; border-top: 1px dashed #999; margin: 8px 0; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 2px 0; vertical-align: top; }
  td.r { text-align: right; white-space: nowrap; padding-left: 8px; }
  .tot td { font-weight: 700; font-size: 14px; }
  .void { color: #b00; font-weight: 700; text-align: center; border: 2px solid #b00; padding: 4px; margin: 8px 0; }
  @media print { body { padding: 0; } }
</style></head>
<body>
  <div class="c">
    <h1>${esc(STUDIO.name)}</h1>
    ${STUDIO.phone ? `<div class="muted">${esc(STUDIO.phone)}</div>` : ""}
    ${STUDIO.address ? `<div class="muted">${esc(STUDIO.address)}</div>` : ""}
  </div>
  <hr>
  <div>Kvitansiya №${r.receiptNo}</div>
  <div class="muted">${niceDate(r.paidAt)} ${formatTime(r.paidAt)}</div>
  ${r.voided ? '<div class="void">BEKOR QILINGAN</div>' : ""}
  <hr>
  <div>${esc(r.client.firstName)} ${esc(r.client.lastName)}</div>
  <div class="muted">${esc(r.client.phone)}</div>
  <div class="muted">Bron: ${niceDate(r.booking.startAt)}, ${formatTime(r.booking.startAt)}–${formatTime(r.booking.endAt)}</div>
  <hr>
  <table>${rows}</table>
  <hr>
  <table>
    <tr><td>Jami</td><td class="r">${formatMoney(r.booking.total)}</td></tr>
    <tr class="tot"><td>To'landi (${methodLabel[r.method].toLowerCase()}${r.isAdvance ? ", avans" : ""})</td><td class="r">${formatMoney(r.amount)}</td></tr>
    <tr><td>Jami to'langan</td><td class="r">${formatMoney(r.booking.paidAmount)}</td></tr>
    <tr><td>Qolgan</td><td class="r">${formatMoney(r.booking.remaining)}</td></tr>
  </table>
  <hr>
  <div class="c muted">Rahmat!</div>
  <script>window.onload = function () { window.print(); };</script>
</body></html>`;

  const w = window.open("", "_blank", "width=420,height=720");
  if (!w) {
    window.alert("Oyna ochilmadi. Brauzerda shu sayt uchun qalqib chiquvchi oynalarga ruxsat bering.");
    return;
  }
  w.document.write(html);
  w.document.close();
}
