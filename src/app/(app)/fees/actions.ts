"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { formatInr } from "@/lib/fees";
import { SheetsError } from "@/lib/google/sheets";
import { getMemberFresh, setMembershipPeriod } from "@/lib/data/members";
import {
  parseCollectForm,
  parsePaymentForm,
  type CollectFieldErrors,
  type CollectFormValues,
  type PaymentFieldErrors,
  type PaymentFormValues,
} from "@/lib/data/payment-input";
import { collectBalance, createPayment, deletePayment, getPayment } from "@/lib/data/payments";

export type PaymentFormState = {
  error?: string;
  errors?: PaymentFieldErrors;
  values?: PaymentFormValues;
};

export type CollectFormState = {
  error?: string;
  errors?: CollectFieldErrors;
  values?: CollectFormValues;
};

export type DeletePaymentState = { error?: string };

const PAYMENT_ID = /^PAY-\d{4,}$/;

function sheetsMessage(err: unknown): string {
  if (err instanceof SheetsError) return err.message;
  console.error("[fees]", err);
  return "Something went wrong while saving. Please try again.";
}

function refresh(memberId?: string, paymentId?: string) {
  revalidatePath("/fees");
  revalidatePath("/dashboard");
  revalidatePath("/members");
  if (memberId) revalidatePath(`/members/${memberId}`);
  if (paymentId) revalidatePath(`/fees/${paymentId}`);
}

/**
 * Records a fee for a membership period. If the period ends after the
 * member's current expiry, the membership is moved onto it (a renewal).
 */
export async function recordPaymentAction(_prev: PaymentFormState, formData: FormData): Promise<PaymentFormState> {
  await requireAdmin();
  const parsed = parsePaymentForm(formData);
  if (!parsed.ok) return { errors: parsed.errors, values: parsed.values };
  const d = parsed.data;

  let paymentId: string;
  let saved: "created" | "renewed" | "membership_failed" = "created";
  try {
    const member = await getMemberFresh(d.memberId);
    if (!member) return { errors: { memberId: "This member no longer exists." }, values: parsed.values };

    paymentId = (await createPayment({ ...d, memberName: member.name })).id;

    if (d.periodEnd > member.expiryDate) {
      try {
        const ok = await setMembershipPeriod(member.id, { plan: d.plan, startDate: d.periodStart, expiryDate: d.periodEnd });
        saved = ok ? "renewed" : "membership_failed";
      } catch (err) {
        // The fee is already saved; say so rather than inviting a duplicate.
        console.error("[fees] payment saved but membership not updated:", err);
        saved = "membership_failed";
      }
    }
  } catch (err) {
    return { error: sheetsMessage(err), values: parsed.values };
  }
  refresh(d.memberId, paymentId);
  redirect(`/fees/${paymentId}?saved=${saved}`);
}

export async function collectBalanceAction(
  id: string,
  _prev: CollectFormState,
  formData: FormData,
): Promise<CollectFormState> {
  await requireAdmin();
  if (!PAYMENT_ID.test(id)) return { error: "Unknown payment record." };
  const parsed = parseCollectForm(formData);
  if (!parsed.ok) return { errors: parsed.errors, values: parsed.values };

  let memberId: string;
  try {
    const result = await collectBalance(id, parsed.data);
    if (!result.ok) {
      if (result.reason === "not_found") return { error: "This payment record no longer exists." };
      return {
        errors: { amount: `Only ${formatInr(result.balance ?? 0)} is still due.` },
        values: parsed.values,
      };
    }
    memberId = result.payment.memberId;
  } catch (err) {
    return { error: sheetsMessage(err), values: parsed.values };
  }
  refresh(memberId, id);
  redirect(`/fees/${id}?saved=collected`);
}

export async function deletePaymentAction(id: string): Promise<DeletePaymentState> {
  await requireAdmin();
  if (!PAYMENT_ID.test(id)) return { error: "Unknown payment record." };
  let memberId: string | undefined;
  try {
    memberId = (await getPayment(id))?.memberId;
    const ok = await deletePayment(id);
    if (!ok) return { error: "This payment record was already deleted." };
  } catch (err) {
    return { error: sheetsMessage(err) };
  }
  refresh(memberId, id);
  redirect(`/fees?deleted=${encodeURIComponent(id)}`);
}
