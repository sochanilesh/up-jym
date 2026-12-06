"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { SheetsError } from "@/lib/google/sheets";
import { trashAllMemberFiles } from "@/lib/data/member-files";
import { createMember, deleteMember, findByPhone, getMemberFresh, updateMember } from "@/lib/data/members";
import { isDriveConfigured } from "@/lib/google/drive";
import { parseMemberForm, type FieldErrors, type MemberFormValues } from "@/lib/data/member-input";

export type MemberFormState = {
  error?: string;
  errors?: FieldErrors;
  values?: MemberFormValues;
  /** Set when the phone belongs to someone else; the form asks to confirm. */
  duplicateOf?: string;
};

const MEMBER_ID = /^BFG-\d{4,}$/;

function sheetsMessage(err: unknown): string {
  if (err instanceof SheetsError) return err.message;
  console.error("[members]", err);
  return "Something went wrong while saving. Please try again.";
}

function refresh(id?: string) {
  revalidatePath("/members");
  revalidatePath("/dashboard");
  if (id) revalidatePath(`/members/${id}`);
}

async function duplicateCheck(phone: string, formData: FormData, exceptId?: string) {
  if (formData.get("confirmDuplicate") === "yes") return null;
  const dupes = await findByPhone(phone, exceptId);
  return dupes.length ? dupes.map((d) => `${d.name} (${d.id})`).join(", ") : null;
}

export async function createMemberAction(_prev: MemberFormState, formData: FormData): Promise<MemberFormState> {
  await requireAdmin();
  const parsed = parseMemberForm(formData);
  if (!parsed.ok) return { errors: parsed.errors, values: parsed.values };

  let id: string;
  try {
    const dup = await duplicateCheck(parsed.data.phone, formData);
    if (dup) return { values: parsed.values, duplicateOf: dup };
    id = (await createMember(parsed.data)).id;
  } catch (err) {
    return { error: sheetsMessage(err), values: parsed.values };
  }
  refresh(id);
  redirect(`/members/${id}?saved=created`);
}

export async function updateMemberAction(
  id: string,
  _prev: MemberFormState,
  formData: FormData,
): Promise<MemberFormState> {
  await requireAdmin();
  if (!MEMBER_ID.test(id)) return { error: "Unknown member." };
  const parsed = parseMemberForm(formData);
  if (!parsed.ok) return { errors: parsed.errors, values: parsed.values };

  try {
    const dup = await duplicateCheck(parsed.data.phone, formData, id);
    if (dup) return { values: parsed.values, duplicateOf: dup };
    const updated = await updateMember(id, parsed.data);
    if (!updated) return { error: "This member no longer exists. They may have been deleted.", values: parsed.values };
  } catch (err) {
    return { error: sheetsMessage(err), values: parsed.values };
  }
  refresh(id);
  redirect(`/members/${id}?saved=updated`);
}

export type DeleteState = { error?: string };

// The (state, formData) arguments come from useActionState; this action only needs the bound member ID.
export async function deleteMemberAction(id: string): Promise<DeleteState> {
  await requireAdmin();
  if (!MEMBER_ID.test(id)) return { error: "Unknown member." };
  try {
    const member = await getMemberFresh(id);
    if (!member) return { error: "This member was already deleted." };
    // Private files go to the Drive trash first (best effort), then the row is removed.
    if (isDriveConfigured()) await trashAllMemberFiles(member);
    const ok = await deleteMember(id);
    if (!ok) return { error: "This member was already deleted." };
  } catch (err) {
    return { error: sheetsMessage(err) };
  }
  refresh(id);
  redirect(`/members?deleted=${encodeURIComponent(id)}`);
}
