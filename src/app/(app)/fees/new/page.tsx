import type { Metadata } from "next";
import { PaymentForm, type PaymentFormMember } from "@/components/fees/payment-form";
import { BackLink } from "@/components/members/back-link";
import { SheetsUnavailable } from "@/components/members/sheets-unavailable";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { requireAdmin } from "@/lib/auth/session";
import { listMembers } from "@/lib/data/members";
import { listPayments } from "@/lib/data/payments";
import { SheetsError, isSheetsConfigured } from "@/lib/google/sheets";
import { todayIso } from "@/lib/membership";
import { recordPaymentAction } from "../actions";

export const metadata: Metadata = { title: "Record payment" };

export default async function NewPaymentPage(props: PageProps<"/fees/new">) {
  await requireAdmin();
  const sp = await props.searchParams;
  const memberParam = typeof sp.member === "string" ? sp.member : "";
  const backHref = memberParam ? `/members/${encodeURIComponent(memberParam)}` : "/fees";

  const shell = (body: React.ReactNode) => (
    <div className="mx-auto max-w-4xl space-y-6">
      <BackLink href={backHref}>{memberParam ? "Member" : "Fees"}</BackLink>
      <PageHeader title="Record payment" description="A payment ID is created automatically when you save." />
      {body}
    </div>
  );

  if (!isSheetsConfigured()) return shell(<SheetsUnavailable />);

  let members: PaymentFormMember[];
  try {
    const [all, payments] = await Promise.all([listMembers(), listPayments()]);
    members = all
      .filter((m) => m.manualStatus === "active" || m.id === memberParam)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((m) => {
        const mine = payments.filter((p) => p.memberId === m.id); // newest first
        const lastFeeByPlan: Record<string, number> = {};
        for (const p of mine) if (!(p.plan in lastFeeByPlan)) lastFeeByPlan[p.plan] = p.amountDue;
        return {
          id: m.id,
          name: m.name,
          plan: m.plan,
          startDate: m.startDate,
          expiryDate: m.expiryDate,
          hasPayments: mine.length > 0,
          lastFeeByPlan,
        };
      });
  } catch (err) {
    return shell(<SheetsUnavailable error={err instanceof SheetsError ? err.message : "Unexpected error."} />);
  }

  if (members.length === 0) {
    return shell(
      <Card>
        <EmptyState
          icon="members"
          className="py-14"
          title="No members yet"
          description="Add a member first, then record their fee."
          action={
            <LinkButton href="/members/new" icon={<Icon name="plus" className="h-4 w-4" />}>
              Add member
            </LinkButton>
          }
        />
      </Card>,
    );
  }

  return shell(
    <PaymentForm
      action={recordPaymentAction}
      members={members}
      initialMemberId={members.some((m) => m.id === memberParam) ? memberParam : ""}
      today={todayIso()}
      cancelHref={backHref}
    />,
  );
}
