import "server-only";
import { computeExpiry, isIsoDate, isPlan, normalizePhone, planMonths } from "@/lib/membership";
import type { MemberInput } from "./members";

export const MEMBER_FIELDS = [
  "name",
  "phone",
  "address",
  "emergencyName",
  "emergencyPhone",
  "joiningDate",
  "plan",
  "startDate",
  "expiryDate",
  "manualStatus",
  "notes",
] as const;

export type MemberField = (typeof MEMBER_FIELDS)[number];
export type MemberFormValues = Partial<Record<MemberField, string>>;
export type FieldErrors = Partial<Record<MemberField, string>>;

const LIMITS: Partial<Record<MemberField, number>> = {
  name: 80,
  address: 250,
  emergencyName: 80,
  notes: 500,
};

/** Server-side validation. Never trust the browser's values. */
export function parseMemberForm(
  formData: FormData,
): { ok: true; data: MemberInput; values: MemberFormValues } | { ok: false; errors: FieldErrors; values: MemberFormValues } {
  const values: MemberFormValues = {};
  for (const f of MEMBER_FIELDS) {
    const raw = formData.get(f);
    const text = typeof raw === "string" ? raw : "";
    // Notes keep their line breaks; every other field is a single line.
    values[f] = (f === "notes" ? text.replace(/\r\n/g, "\n") : text.replace(/\s+/g, " ")).trim();
  }
  const v = values as Record<MemberField, string>;
  const errors: FieldErrors = {};

  for (const [f, max] of Object.entries(LIMITS) as [MemberField, number][]) {
    if (v[f].length > max) errors[f] = `Keep this under ${max} characters.`;
  }

  if (v.name.length < 2) errors.name = "Enter the member's full name.";

  const phone = normalizePhone(v.phone);
  if (!phone) errors.phone = "Enter a valid 10-digit mobile number.";

  let emergencyPhone = "";
  if (v.emergencyPhone) {
    const p = normalizePhone(v.emergencyPhone);
    if (!p) errors.emergencyPhone = "Enter a valid 10-digit mobile number, or leave it blank.";
    else emergencyPhone = p;
  }
  if (phone && emergencyPhone && phone === emergencyPhone) {
    errors.emergencyPhone = "Use someone else's number for the emergency contact.";
  }

  if (!isIsoDate(v.joiningDate)) errors.joiningDate = "Pick the joining date.";
  if (!isIsoDate(v.startDate)) errors.startDate = "Pick the membership start date.";
  if (!isPlan(v.plan)) errors.plan = "Choose a membership plan.";

  let expiry = v.expiryDate;
  const months = planMonths(v.plan);
  if (!errors.plan && !errors.startDate) {
    if (months) {
      expiry = computeExpiry(v.startDate, months); // recompute; ignore the browser's value
    } else if (!isIsoDate(expiry)) {
      errors.expiryDate = "Pick the expiry date for a custom plan.";
    }
    if (!errors.expiryDate && expiry < v.startDate) {
      errors.expiryDate = "Expiry can't be before the start date.";
    }
  }

  const manualStatus = v.manualStatus === "inactive" ? "inactive" : "active";

  if (Object.keys(errors).length) return { ok: false, errors, values };

  return {
    ok: true,
    values,
    data: {
      name: v.name,
      phone: phone!,
      address: v.address,
      emergencyName: v.emergencyName,
      emergencyPhone,
      joiningDate: v.joiningDate,
      plan: v.plan,
      startDate: v.startDate,
      expiryDate: expiry,
      manualStatus,
      notes: v.notes,
    },
  };
}
