import "server-only";
import { MAX_FEE, isPaymentMethod, parseAmount } from "@/lib/fees";
import { computeExpiry, isIsoDate, isPlan, planMonths, todayIso } from "@/lib/membership";

export const PAYMENT_FIELDS = [
  "memberId",
  "plan",
  "periodStart",
  "periodEnd",
  "amountDue",
  "amountPaid",
  "paymentDate",
  "method",
  "balanceDueBy",
  "notes",
] as const;

export type PaymentField = (typeof PAYMENT_FIELDS)[number];
export type PaymentFormValues = Partial<Record<PaymentField, string>>;
export type PaymentFieldErrors = Partial<Record<PaymentField, string>>;

export type ParsedPayment = {
  memberId: string;
  plan: string;
  periodStart: string;
  periodEnd: string;
  amountDue: number;
  amountPaid: number;
  paymentDate: string;
  method: string;
  balanceDueBy: string;
  notes: string;
};

const MEMBER_ID = /^BFG-\d{4,}$/;

function readValues<F extends string>(formData: FormData, fields: readonly F[]): Record<F, string> {
  const values = {} as Record<F, string>;
  for (const f of fields) {
    const raw = formData.get(f);
    const text = typeof raw === "string" ? raw : "";
    values[f] = (f === "notes" ? text.replace(/\r\n/g, "\n") : text.replace(/\s+/g, " ")).trim();
  }
  return values;
}

/** Server-side validation for a new fee. Never trust the browser's values. */
export function parsePaymentForm(
  formData: FormData,
): { ok: true; data: ParsedPayment; values: PaymentFormValues } | { ok: false; errors: PaymentFieldErrors; values: PaymentFormValues } {
  const v = readValues(formData, PAYMENT_FIELDS);
  const errors: PaymentFieldErrors = {};
  const today = todayIso();

  if (!MEMBER_ID.test(v.memberId)) errors.memberId = "Choose a member.";
  if (!isPlan(v.plan)) errors.plan = "Choose a plan.";
  if (!isIsoDate(v.periodStart)) errors.periodStart = "Pick the date this period starts.";

  let periodEnd = v.periodEnd;
  const months = planMonths(v.plan);
  if (!errors.plan && !errors.periodStart) {
    if (months) periodEnd = computeExpiry(v.periodStart, months); // recompute; ignore the browser's value
    else if (!isIsoDate(periodEnd)) errors.periodEnd = "Pick the last day of this custom period.";
    if (!errors.periodEnd && periodEnd < v.periodStart) errors.periodEnd = "The period can't end before it starts.";
  }

  const amountDue = parseAmount(v.amountDue);
  if (amountDue === null || amountDue < 1) errors.amountDue = "Enter the fee in rupees.";
  else if (amountDue > MAX_FEE) errors.amountDue = "That amount looks too large.";

  const amountPaid = v.amountPaid === "" ? 0 : parseAmount(v.amountPaid);
  if (amountPaid === null) errors.amountPaid = "Enter the amount received in rupees, or 0.";
  else if (amountDue !== null && amountPaid > amountDue) errors.amountPaid = "Can't be more than the fee.";

  const paid = amountPaid ?? 0;
  let paymentDate = "";
  let method = "";
  if (paid > 0) {
    if (!isIsoDate(v.paymentDate)) errors.paymentDate = "Pick the date the money was received.";
    else if (v.paymentDate > today) errors.paymentDate = "The payment date can't be in the future.";
    else paymentDate = v.paymentDate;
    if (!isPaymentMethod(v.method)) errors.method = "Choose how it was paid.";
    else method = v.method;
  }

  let balanceDueBy = "";
  if (amountDue !== null && paid < amountDue) {
    if (!isIsoDate(v.balanceDueBy)) errors.balanceDueBy = "Pick when the remaining amount is due.";
    else balanceDueBy = v.balanceDueBy;
  }

  if (v.notes.length > 300) errors.notes = "Keep this under 300 characters.";

  if (Object.keys(errors).length) return { ok: false, errors, values: v };
  return {
    ok: true,
    values: v,
    data: {
      memberId: v.memberId,
      plan: v.plan,
      periodStart: v.periodStart,
      periodEnd,
      amountDue: amountDue!,
      amountPaid: paid,
      paymentDate,
      method,
      balanceDueBy,
      notes: v.notes,
    },
  };
}

export const COLLECT_FIELDS = ["amount", "paymentDate", "method"] as const;
export type CollectField = (typeof COLLECT_FIELDS)[number];
export type CollectFieldErrors = Partial<Record<CollectField, string>>;
export type CollectFormValues = Partial<Record<CollectField, string>>;

export function parseCollectForm(
  formData: FormData,
):
  | { ok: true; data: { amount: number; date: string; method: string }; values: CollectFormValues }
  | { ok: false; errors: CollectFieldErrors; values: CollectFormValues } {
  const v = readValues(formData, COLLECT_FIELDS);
  const errors: CollectFieldErrors = {};
  const amount = parseAmount(v.amount);
  if (amount === null || amount < 1) errors.amount = "Enter the amount received in rupees.";
  if (!isIsoDate(v.paymentDate)) errors.paymentDate = "Pick the date the money was received.";
  else if (v.paymentDate > todayIso()) errors.paymentDate = "The payment date can't be in the future.";
  if (!isPaymentMethod(v.method)) errors.method = "Choose how it was paid.";
  if (Object.keys(errors).length) return { ok: false, errors, values: v };
  return { ok: true, values: v, data: { amount: amount!, date: v.paymentDate, method: v.method } };
}
