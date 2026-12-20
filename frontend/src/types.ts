export type Status = "PENDING" | "CONFIRMED" | "COMPLETED" | "NO_SHOW" | "CANCELLED";
export type PaymentStatus = "UNPAID" | "PARTIAL" | "PAID";
export type PaymentMethod = "CASH" | "CARD" | "TRANSFER";

export const statusLabel: Record<Status, string> = {
  PENDING: "Kutilmoqda",
  CONFIRMED: "Tasdiqlangan",
  COMPLETED: "Bajarilgan",
  NO_SHOW: "Kelmadi",
  CANCELLED: "Bekor qilingan",
};

export const paymentLabel: Record<PaymentStatus, string> = {
  UNPAID: "To'lanmagan",
  PARTIAL: "Qisman to'langan",
  PAID: "To'langan",
};

export const methodLabel: Record<PaymentMethod, string> = {
  CASH: "Naqd",
  CARD: "Karta",
  TRANSFER: "O'tkazma",
};

export interface Client {
  id: number;
  firstName: string;
  lastName: string;
  phone: string;
}

export interface Service {
  id: number;
  name: string;
  pricingType: "HOURLY" | "FIXED";
  price: number;
  isActive: boolean;
}

// Kalendar ro'yxatidagi bron
export interface BookingListItem {
  id: number;
  startAt: string;
  endAt: string;
  status: Status;
  allowOverlap: boolean;
  total: number;
  paidAmount: number;
  paymentStatus: PaymentStatus;
  client: Client;
  items: { quantity: number; service: { name: string } }[];
}

export interface PaymentRecord {
  id: number;
  amount: number;
  method: PaymentMethod;
  isAdvance: boolean;
  paidAt: string;
  note: string | null;
  voidedAt: string | null;
  voidReason: string | null;
}

// Bitta bronning to'liq ma'lumoti
export interface BookingDetail {
  id: number;
  startAt: string;
  endAt: string;
  status: Status;
  allowOverlap: boolean;
  subtotal: number;
  discount: number;
  total: number;
  paidAmount: number;
  paymentStatus: PaymentStatus;
  note: string | null;
  client: Client;
  items: {
    id: number;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    service: { name: string };
  }[];
  payments: PaymentRecord[];
}

// ---- Moliya hisobotlari ----

export interface Kpi {
  bookings: number;
  clients: number;
  newClients: number;
  hours: number;
  turnover: number;
  discounts: number;
  collected: number;
  expenses: number;
  net: number;
  avgCheck: number;
  noShows: number;
  cancelled: number;
}

export interface MonthReport {
  month: string;
  kpi: Kpi;
  previous: Kpi;
  debt: { total: number; count: number };
  byService: { name: string; count: number; revenue: number }[];
  topClients: { id: number; name: string; phone: string; visits: number; total: number }[];
  daily: { date: string; turnover: number; collected: number; expenses: number }[];
}

export interface YearRow {
  month: number;
  bookings: number;
  clients: number;
  newClients: number;
  hours: number;
  turnover: number;
  collected: number;
  expenses: number;
  net: number;
}

export interface YearReport {
  year: number;
  months: YearRow[];
  totals: Omit<YearRow, "month">;
}

// ---- Kunlik hisobot va mijozlar tarixi ----

export const sourceLabel: Record<string, string> = {
  INSTAGRAM: "Instagram",
  TELEGRAM: "Telegram",
  REFERRAL: "Tanish orqali",
  WALK_IN: "O'zi kirib kelgan",
  OTHER: "Boshqa",
};

export interface VisitItem {
  name: string;
  quantity: number;
  unit: string;
  lineTotal: number;
}

export interface DayVisit {
  bookingId: number;
  startAt: string;
  endAt: string;
  status: Status;
  client: { id: number; name: string; phone: string };
  items: VisitItem[];
  total: number;
  paidAmount: number;
  remaining: number;
  paymentStatus: PaymentStatus;
}

export interface DayPayment {
  id: number;
  paidAt: string;
  amount: number;
  method: PaymentMethod;
  isAdvance: boolean;
  bookingId: number;
  clientId: number;
  clientName: string;
}

export interface DayReport {
  date: string;
  summary: {
    visitors: number;
    bookings: number;
    noShows: number;
    hours: number;
    billed: number;
    collected: number;
    byMethod: { CASH: number; CARD: number; TRANSFER: number };
    remaining: number;
  };
  byService: { name: string; count: number; revenue: number }[];
  visits: DayVisit[];
  payments: DayPayment[];
}

export interface ClientRow {
  id: number;
  firstName: string;
  lastName: string;
  phone: string;
  telegramConnected?: boolean;
  telegramUsername?: string | null;
  createdAt: string;
  visits: number;
  upcoming: number;
  lastVisit: string | null;
  totalBilled: number;
  totalPaid: number;
  debt: number;
}

export interface ClientsOverview {
  items: ClientRow[];
  totalDebt: number;
}

export interface HistoryBooking {
  id: number;
  startAt: string;
  endAt: string;
  status: Status;
  isPast: boolean;
  total: number;
  discount: number;
  paidAmount: number;
  paymentStatus: PaymentStatus;
  remaining: number;
  items: VisitItem[];
}

export interface ClientHistory {
  client: {
    id: number;
    firstName: string;
    lastName: string;
    phone: string;
    telegramChatId?: string | null;
    telegramUsername?: string | null;
    source: string | null;
    note: string | null;
    createdAt: string;
  };
  summary: {
    visits: number;
    upcoming: number;
    totalBilled: number;
    totalPaid: number;
    debt: number;
    firstVisit: string | null;
    lastVisit: string | null;
  };
  bookings: HistoryBooking[];
}

// ---- Kassa va sozlamalar ----

export interface Account {
  id: number;
  name: string;
  type: "CASH" | "CARD" | "BANK";
  paymentMethod: PaymentMethod | null;
  openingBalance: number;
  isActive: boolean;
  balance: number;
}

export interface Category {
  id: number;
  name: string;
  kind: "INCOME" | "EXPENSE";
  isActive: boolean;
}

export type AdminRole = "SUPERADMIN" | "ADMIN";

export interface AdminUser {
  id: number;
  login: string;
  role: AdminRole;
  isActive: boolean;
  loginCount: number;
  lastLoginAt: string | null;
  lastSeenAt: string | null;
  createdAt: string;
  studioName?: string | null;
  telegramBotUsername?: string | null;
  errorCount: number;
}

export interface UserErrorLog {
  id: number;
  adminId: number | null;
  login: string | null;
  path: string | null;
  method: string | null;
  status: number | null;
  message: string;
  details: string | null;
  resolved: boolean;
  createdAt: string;
}

export interface UsersOverview {
  summary: {
    totalUsers: number;
    totalAdmins: number;
    activeAdmins: number;
    blockedAdmins: number;
    loggedInUsers: number;
    loggedInAdmins: number;
    activeToday: number;
    totalLogins: number;
    unresolvedErrors: number;
  };
  users: AdminUser[];
  errors: UserErrorLog[];
}

export interface Txn {
  id: number;
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  amount: number;
  occurredAt: string;
  counterparty: string | null;
  note: string | null;
  paymentId: number | null;
  voidedAt: string | null;
  voidReason: string | null;
  account: { id: number; name: string };
  toAccount: { id: number; name: string } | null;
  category: { id: number; name: string } | null;
}

// ---- SMS ----

export type SmsType =
  | "CONFIRMATION"
  | "REMINDER_DAY"
  | "REMINDER_HOUR"
  | "RESCHEDULED"
  | "CANCELLATION";

export type SmsStatus = "PENDING" | "SENT" | "FAILED";

export const smsTypeLabel: Record<SmsType, string> = {
  CONFIRMATION: "Tasdiqlash",
  REMINDER_DAY: "1 kun oldin eslatma",
  REMINDER_HOUR: "2 soat oldin eslatma",
  RESCHEDULED: "Vaqt ko'chirildi",
  CANCELLATION: "Bekor qilindi",
};

export const smsStatusLabel: Record<SmsStatus, string> = {
  PENDING: "Kutilmoqda",
  SENT: "Yuborildi",
  FAILED: "Xato",
};

export interface SmsStatusInfo {
  provider: "console" | "eskiz" | "gateway";
  configured: boolean;
  from: string;
  counts: { pending: number; sent: number; failed: number };
}

export interface SmsLogItem {
  id: number;
  type: SmsType;
  channel?: "auto" | "telegram" | "sms";
  phone: string;
  text: string;
  status: SmsStatus;
  error: string | null;
  attempts: number;
  scheduledAt: string;
  sentAt: string | null;
  bookingId: number | null;
  clientName?: string;
}

export interface TelegramSettings {
  studioName: string;
  studioPhone: string;
  studioAddress: string;
  studioHours: string;
  studioLat: number | null;
  studioLng: number | null;
  studioAbout: string;
  hasBot: boolean;
  botUsername: string | null;
  maskedToken: string | null;
  webhookUrl: string;
  stats: {
    totalClients: number;
    linkedClients: number;
  };
}
