import { BUSINESS_TIME_ZONE } from "@/lib/backoffice/time";

const dateFmt = new Intl.DateTimeFormat("en-US", { timeZone: BUSINESS_TIME_ZONE, month: "short", day: "numeric", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: BUSINESS_TIME_ZONE,
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
const timeFmt = new Intl.DateTimeFormat("en-US", { timeZone: BUSINESS_TIME_ZONE, hour: "numeric", minute: "2-digit" });
const moneyFmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2, minimumFractionDigits: 0 });

function toDate(value: string): Date {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00Z`) : new Date(value);
}

export function formatDate(value: string | null | undefined): string {
  return value ? dateFmt.format(toDate(value)) : "—";
}

export function formatDateTime(value: string | null | undefined): string {
  return value ? `${dateTimeFmt.format(toDate(value))} CT` : "—";
}

export function formatTime(value: string): string {
  return timeFmt.format(toDate(value));
}

export function formatMoney(value: number | null | undefined): string {
  return value == null ? "—" : moneyFmt.format(value);
}

export function formatCents(value: number | null | undefined): string {
  return value == null ? "—" : moneyFmt.format(value / 100);
}

export function formatPay(min: number | null, max: number | null, period: string | null): string {
  if (min == null && max == null) return "Pay not set";
  const range = min != null && max != null && min !== max ? `${formatMoney(min)}–${formatMoney(max)}` : formatMoney(min ?? max);
  return period ? `${range} / ${period}` : range;
}

/** `in_progress` → `In progress`. */
export function humanize(value: string | null | undefined): string {
  if (!value) return "—";
  const text = value.replace(/[_-]+/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function isUuid(value: string | null | undefined): value is string {
  return Boolean(value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value));
}

export function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}
