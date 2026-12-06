import type { Metadata } from "next";
import { BackLink } from "@/components/members/back-link";
import { MemberForm } from "@/components/members/member-form";
import { SheetsUnavailable } from "@/components/members/sheets-unavailable";
import { PageHeader } from "@/components/ui/page-header";
import { requireAdmin } from "@/lib/auth/session";
import { isSheetsConfigured } from "@/lib/google/sheets";
import { computeExpiry, todayIso } from "@/lib/membership";
import { createMemberAction } from "../actions";

export const metadata: Metadata = { title: "Add member" };

export default async function NewMemberPage() {
  await requireAdmin();
  const today = todayIso();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <BackLink href="/members">Members</BackLink>
      <PageHeader title="Add member" description="A member ID is created automatically when you save." />
      {!isSheetsConfigured() ? (
        <SheetsUnavailable />
      ) : (
        <MemberForm
          mode="create"
          action={createMemberAction}
          cancelHref="/members"
          defaults={{
            name: "",
            phone: "",
            address: "",
            emergencyName: "",
            emergencyPhone: "",
            joiningDate: today,
            plan: "Monthly",
            startDate: today,
            expiryDate: computeExpiry(today, 1),
            manualStatus: "active",
            notes: "",
          }}
        />
      )}
    </div>
  );
}
