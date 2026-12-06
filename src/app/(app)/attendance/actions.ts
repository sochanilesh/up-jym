"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { checkIn, checkOut, deleteVisit } from "@/lib/data/attendance";
import { getMemberFresh } from "@/lib/data/members";
import { SheetsError } from "@/lib/google/sheets";

export type AttendanceActionState = { error?: string };

const MEMBER_ID = /^BFG-\d{4,}$/;
const VISIT_ID = /^ATT-\d{5,}$/;

function sheetsMessage(err: unknown): string {
  if (err instanceof SheetsError) return err.message;
  console.error("[attendance]", err);
  return "Something went wrong while saving. Please try again.";
}

/** Only ever send people back to one of our own pages. */
function safeReturn(formData: FormData): string {
  const raw = formData.get("returnTo");
  const value = typeof raw === "string" ? raw : "";
  const ok =
    /^\/(attendance|dashboard|members\/BFG-\d{4,})(\?[\w=&%.:+-]*)?$/.test(value) && !value.includes("//") && !value.includes("\\");
  return ok ? value : "/attendance";
}

/** Appends the result notice, replacing any older one. */
function withNotice(path: string, params: Record<string, string>): string {
  const [base, qs = ""] = path.split("?");
  const sp = new URLSearchParams(qs);
  for (const k of ["notice", "m", "t"]) sp.delete(k);
  for (const [k, v] of Object.entries(params)) sp.set(k, v);
  return `${base}?${sp.toString()}`;
}

function refresh(memberId?: string) {
  revalidatePath("/attendance");
  revalidatePath("/dashboard");
  if (memberId) revalidatePath(`/members/${memberId}`);
}

export async function checkInAction(
  memberId: string,
  _prev: AttendanceActionState,
  formData: FormData,
): Promise<AttendanceActionState> {
  await requireAdmin();
  if (!MEMBER_ID.test(memberId)) return { error: "Unknown member." };
  const back = safeReturn(formData);

  let target: string;
  try {
    const member = await getMemberFresh(memberId);
    if (!member) return { error: "This member no longer exists." };
    if (member.manualStatus === "inactive") {
      return { error: "This member is marked inactive. Set them to active on their profile first." };
    }
    const result = await checkIn(member);
    target = result.ok
      ? withNotice(back, { notice: "in", m: member.id, t: result.visit.checkIn })
      : withNotice(back, { notice: "inside", m: member.id, t: result.since });
  } catch (err) {
    return { error: sheetsMessage(err) };
  }
  refresh(memberId);
  redirect(target);
}

export async function checkOutAction(
  visitId: string,
  _prev: AttendanceActionState,
  formData: FormData,
): Promise<AttendanceActionState> {
  await requireAdmin();
  if (!VISIT_ID.test(visitId)) return { error: "Unknown visit." };
  const back = safeReturn(formData);

  let target: string;
  let memberId: string | undefined;
  try {
    const result = await checkOut(visitId);
    if (!result.ok && result.reason === "not_found") return { error: "This visit no longer exists." };
    const visit = result.visit!;
    memberId = visit.memberId;
    target = withNotice(back, { notice: result.ok ? "out" : "already_out", m: visit.memberId, t: visit.checkOut });
  } catch (err) {
    return { error: sheetsMessage(err) };
  }
  refresh(memberId);
  redirect(target);
}

export async function deleteVisitAction(
  visitId: string,
  _prev: AttendanceActionState,
  formData: FormData,
): Promise<AttendanceActionState> {
  await requireAdmin();
  if (!VISIT_ID.test(visitId)) return { error: "Unknown visit." };
  const back = safeReturn(formData);

  let target: string;
  let memberId: string | undefined;
  try {
    const removed = await deleteVisit(visitId);
    if (!removed) return { error: "This visit was already removed." };
    memberId = removed.memberId;
    target = withNotice(back, { notice: "removed", m: removed.memberId });
  } catch (err) {
    return { error: sheetsMessage(err) };
  }
  refresh(memberId);
  redirect(target);
}
