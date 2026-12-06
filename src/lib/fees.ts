/**
 * Fee rules shared by server and browser code (no secrets here).
 * Amounts are whole rupees.
 */

export const PAYMENT_METHODS = ["Cash", "UPI", "Card", "Bank transfer", "Other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export function isPaymentMethod(value: string): value is PaymentMethod {
  return (PAYMENT_METHODS as readonly string[]).includes(value);
}

export const MAX_FEE = 1_000_000;

export type FeeStatus = "paid" | "partial" | "pending";

export const FEE_STATUS_LABEL: Record<FeeStatus, string> = {
  paid: "Paid",
  partial: "Partially paid",
  pending: "Pending",
};

export function feeStatus(amountDue: number, amountPaid: number): FeeStatus {
  if (amountPaid >= amountDue) return "paid";
  if (amountPaid > 0) return "partial";
  return "pending";
}

/** 1500 → "₹1,500"; Indian digit grouping (1,00,000). */
export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
}

/** Parses a typed rupee amount ("1,500", "₹ 1500") into a whole number, or null. */
export function parseAmount(input: string): number | null {
  const cleaned = input.replace(/[₹,\s]/g, "");
  if (!/^\d+$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isSafeInteger(n) ? n : null;
}

/** "Due in 3 days", "Due today", "Overdue by 5 days". */
export function dueLabel(daysUntil: number): string {
  if (daysUntil === 0) return "Due today";
  if (daysUntil > 0) return `Due in ${daysUntil} day${daysUntil === 1 ? "" : "s"}`;
  const late = -daysUntil;
  return `Overdue by ${late} day${late === 1 ? "" : "s"}`;
}

/** Reminders look this many days ahead. */
export const REMINDER_WINDOW_DAYS = 7;
