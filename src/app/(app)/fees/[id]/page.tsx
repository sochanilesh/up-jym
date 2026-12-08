import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { CollectForm } from "@/components/fees/collect-form";
import { DeletePaymentButton } from "@/components/fees/delete-payment-button";
import { DueBadge, FeeStatusBadge } from "@/components/fees/fee-badges";
import { BackLink } from "@/components/members/back-link";
import { SheetsUnavailable } from "@/components/members/sheets-unavailable";
import { Alert } from "@/components/ui/alert";
import { LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/session";
import { getMember } from "@/lib/data/members";
import { getPayment, type Payment } from "@/lib/data/payments";
import { formatInr } from "@/lib/fees";
import { SheetsError } from "@/lib/google/sheets";
import { daysBetween, formatDate, isIsoDate, todayIso } from "@/lib/membership";
import { collectBalanceAction, deletePaymentAction } from "../actions";

export async function generateMetadata(props: PageProps<"/fees/[id]">): Promise<Metadata> {
  const { id } = await props.params;
  return { title: id };
}

const SAVED: Record<string, { tone: "success" | "warning"; text: string }> = {
  created: { tone: "success", text: "Payment saved to Google Sheets." },
  renewed: { tone: "success", text: "Payment saved and membership renewed." },
  collected: { tone: "success", text: "Payment added to this fee." },
  membership_failed: {
    tone: "warning",
    text: "The payment was saved, but the member's membership dates couldn't be updated. Edit the member to set the new plan and dates.",
  },
};

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 px-5 py-3.5 sm:grid-cols-3 sm:gap-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-sm font-medium sm:col-span-2">{children}</dd>
    </div>
  );
}

export default async function PaymentPage(props: PageProps<"/fees/[id]">) {
  await requireAdmin();
  const { id } = await props.params;
  const sp = await props.searchParams;
  const saved = typeof sp.saved === "string" ? SAVED[sp.saved] : undefined;

  let payment: Payment | null;
  let memberExists = false;
  try {
    payment = await getPayment(decodeURIComponent(id));
    if (payment) {
      const member = await getMember(payment.memberId);
      memberExists = Boolean(member);
      if (member) payment = { ...payment, memberName: member.name };
    }
  } catch (err) {
    return (
      <div className="space-y-6">
        <BackLink href="/fees">Fees</BackLink>
        <SheetsUnavailable error={err instanceof SheetsError ? err.message : "Unexpected error."} />
      </div>
    );
  }
  if (!payment) notFound();

  const today = todayIso();
  const balanceDays = isIsoDate(payment.balanceDueBy) ? daysBetween(today, payment.balanceDueBy) : null;

  return (
    <div className="space-y-6">
      <BackLink href="/fees">Fees</BackLink>

      {saved && <Alert tone={saved.tone}>{saved.text}</Alert>}

      <Card className="card-wash p-5 sm:p-6" style={{ "--wash": "#a3e635" } as CSSProperties}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold sm:text-3xl">{formatInr(payment.amountDue)}</h1>
              <FeeStatusBadge status={payment.status} />
            </div>
            <p className="tabular mt-1 text-sm text-muted">
              {payment.id} · {payment.memberName} ({payment.memberId})
            </p>
          </div>
          {memberExists ? (
            <LinkButton href={`/members/${payment.memberId}`} variant="secondary">
              View member
            </LinkButton>
          ) : (
            <span className="text-sm text-muted">This member has been deleted.</span>
          )}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Period" icon="clock" tone="info" />
          <dl className="divide-y divide-divider">
            <Row label="Plan">{payment.plan || "—"}</Row>
            <Row label="From">{formatDate(payment.periodStart)}</Row>
            <Row label="Until">{formatDate(payment.periodEnd)}</Row>
            <Row label="Next fee due">{formatDate(payment.nextDueDate)}</Row>
          </dl>
        </Card>

        <Card>
          <CardHeader title="Payment" icon="fees" tone="primary" />
          <dl className="divide-y divide-divider">
            <Row label="Fee">
              <span className="tabular">{formatInr(payment.amountDue)}</span>
            </Row>
            <Row label="Paid">
              <span className="tabular">{formatInr(payment.amountPaid)}</span>
              {payment.paymentDate && (
                <span className="ml-2 text-muted">
                  last on {formatDate(payment.paymentDate)}
                  {payment.method ? ` · ${payment.method}` : ""}
                </span>
              )}
            </Row>
            <Row label="Balance">
              <span className="tabular">{formatInr(payment.balance)}</span>
              {payment.balance > 0 && balanceDays !== null && (
                <span className="ml-2 inline-flex flex-wrap items-center gap-2">
                  <span className="text-muted">by {formatDate(payment.balanceDueBy)}</span>
                  <DueBadge daysUntil={balanceDays} />
                </span>
              )}
            </Row>
          </dl>
        </Card>
      </div>

      {payment.balance > 0 && memberExists && (
        <Card>
          <CardHeader title="Collect balance" icon="wallet" tone="warning" description={`${formatInr(payment.balance)} is still due on this fee.`} />
          <CollectForm action={collectBalanceAction.bind(null, payment.id)} balance={payment.balance} today={today} />
        </Card>
      )}

      {payment.notes && (
        <Card>
          <CardHeader title="Notes" icon="edit" tone="neutral" />
          <p className="whitespace-pre-line px-5 py-4 text-sm">{payment.notes}</p>
        </Card>
      )}

      <Card className="p-5">
        <h2 className="font-semibold">Delete payment record</h2>
        <p className="mt-1 text-sm text-muted">Use this to remove a fee recorded by mistake. The member&apos;s membership dates are not changed.</p>
        <div className="mt-4">
          <DeletePaymentButton paymentId={payment.id} action={deletePaymentAction.bind(null, payment.id)} />
        </div>
      </Card>
    </div>
  );
}
