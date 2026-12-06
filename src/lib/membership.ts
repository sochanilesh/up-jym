/**
 * Membership rules shared by server and browser code (no secrets here).
 * Dates are plain "YYYY-MM-DD" strings in the gym's time zone.
 */
import { GYM_TIMEZONE } from "@/lib/time";

export const PLANS = [
  { value: "Monthly", months: 1 },
  { value: "Quarterly", months: 3 },
  { value: "Half-yearly", months: 6 },
  { value: "Yearly", months: 12 },
  { value: "Custom", months: null },
] as const;

export type PlanName = (typeof PLANS)[number]["value"];

export function planMonths(plan: string): number | null {
  return PLANS.find((p) => p.value === plan)?.months ?? null;
}

export function isPlan(value: string): value is PlanName {
  return PLANS.some((p) => p.value === value);
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string): boolean {
  if (!ISO.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Today in the gym's time zone. */
export function todayIso(timeZone = GYM_TIMEZONE): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(),
  );
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Last valid day of a plan: start + N months − 1 day.
 * 1 Nov + Monthly → 30 Nov; 31 Jan + Monthly → 28/29 Feb.
 */
export function computeExpiry(startIso: string, months: number): string {
  const [y, m, d] = startIso.split("-").map(Number);
  const targetMonthIndex = m - 1 + months;
  const ty = y + Math.floor(targetMonthIndex / 12);
  const tm = ((targetMonthIndex % 12) + 12) % 12;
  const daysInTarget = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
  const end = new Date(Date.UTC(ty, tm, Math.min(d, daysInTarget)));
  end.setUTCDate(end.getUTCDate() - 1);
  return `${end.getUTCFullYear()}-${pad(end.getUTCMonth() + 1)}-${pad(end.getUTCDate())}`;
}

/** "2026-11-30" + 1 → "2026-12-01" */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso}T00:00:00Z`);
  const b = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

export type MemberStatus = "active" | "expiring" | "expired" | "inactive";

export const EXPIRING_WITHIN_DAYS = 7;

export function memberStatus(manualStatus: string, expiryIso: string, today = todayIso()): MemberStatus {
  if (manualStatus === "inactive") return "inactive";
  if (!isIsoDate(expiryIso)) return "active";
  const left = daysBetween(today, expiryIso);
  if (left < 0) return "expired";
  if (left <= EXPIRING_WITHIN_DAYS) return "expiring";
  return "active";
}

export const STATUS_LABEL: Record<MemberStatus, string> = {
  active: "Active",
  expiring: "Expiring soon",
  expired: "Expired",
  inactive: "Inactive",
};

/** "2026-11-29" → "29 Nov 2026" */
export function formatDate(iso: string): string {
  if (!isIsoDate(iso)) return iso || "—";
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

/** Indian mobile → 10 digits, or null if it isn't one. */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

/** "9876543210" → "98765 43210" */
export function formatPhone(phone: string): string {
  return /^\d{10}$/.test(phone) ? `${phone.slice(0, 5)} ${phone.slice(5)}` : phone || "—";
}

/** Search helper: name or member ID contains the text, or phone contains 3+ typed digits. */
export function memberMatches(m: { name: string; id: string; phone: string }, q: string): boolean {
  if (!q) return true;
  const needle = q.toLowerCase();
  const digits = q.replace(/\D/g, "");
  return (
    m.name.toLowerCase().includes(needle) ||
    m.id.toLowerCase().includes(needle) ||
    (digits.length >= 3 && m.phone.includes(digits))
  );
}
