import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/members/back-link";
import { MemberForm } from "@/components/members/member-form";
import { SheetsUnavailable } from "@/components/members/sheets-unavailable";
import { PageHeader } from "@/components/ui/page-header";
import { requireAdmin } from "@/lib/auth/session";
import { getMember, type Member } from "@/lib/data/members";
import { SheetsError } from "@/lib/google/sheets";
import { updateMemberAction } from "../../actions";

export const metadata: Metadata = { title: "Edit member" };

export default async function EditMemberPage(props: PageProps<"/members/[id]/edit">) {
  await requireAdmin();
  const { id } = await props.params;

  let member: Member | null;
  try {
    member = await getMember(decodeURIComponent(id));
  } catch (err) {
    return <SheetsUnavailable error={err instanceof SheetsError ? err.message : "Unexpected error."} />;
  }
  if (!member) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <BackLink href={`/members/${member.id}`}>{member.name}</BackLink>
      <PageHeader title="Edit member" description={member.id} />
      <MemberForm
        mode="edit"
        action={updateMemberAction.bind(null, member.id)}
        cancelHref={`/members/${member.id}`}
        defaults={{
          name: member.name,
          phone: member.phone,
          address: member.address,
          emergencyName: member.emergencyName,
          emergencyPhone: member.emergencyPhone,
          joiningDate: member.joiningDate,
          plan: member.plan,
          startDate: member.startDate,
          expiryDate: member.expiryDate,
          manualStatus: member.manualStatus,
          notes: member.notes,
        }}
      />
    </div>
  );
}
