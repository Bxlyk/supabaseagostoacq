/** Input checks shared by the server actions. Server actions can be called with any payload. */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** True when the value is absent or a valid id. */
export function isOptionalId(value: unknown): boolean {
  return value == null || value === "" || isId(value);
}

export function oneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (list as readonly string[]).includes(value);
}

/** Trimmed, length-capped text, or null when empty or not a string. */
export function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim().slice(0, max);
  return t || null;
}

/** `YYYY-MM-DD` that names a real calendar day. */
export function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value;
}

/** ISO timestamp, or null. */
export function timestamp(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

export function isNumberIn(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

export const MAX_MONEY = 10_000_000;

export function isMoney(value: unknown): value is number {
  return isNumberIn(value, 0, MAX_MONEY);
}

export function cents(value: number): number {
  return Math.round(value * 100) / 100;
}

/** An http(s) URL, null when empty, or "invalid". */
export function webUrl(value: unknown, max = 2000): string | null | "invalid" {
  if (value == null) return null;
  if (typeof value !== "string") return "invalid";
  const raw = value.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "invalid";
    const out = parsed.toString();
    return out.length <= max ? out : "invalid";
  } catch {
    return "invalid";
  }
}

export function isEmail(value: string): boolean {
  return value.length <= 320 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value);
}

/** Deduplicated short strings. */
export function stringList(value: unknown, max: number, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.flatMap((v) => text(v, max) ?? []))].slice(0, limit);
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export const JOB_TYPES = ["Full-time", "Part-time", "Contract", "Temp", "Temp-to-hire"] as const;
export const PAY_PERIODS = ["hour", "week", "month", "year"] as const;
export const URGENCIES = ["low", "normal", "urgent"] as const;
export const INTERVIEW_FORMATS = ["phone", "video", "onsite"] as const;
export const OPEN_JOB_ORDER_STATUSES = ["received", "sourcing", "interviewing"] as const;
