import Link from "next/link";
import { LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import type { Payment } from "@/lib/data/payments";
import { formatInr } from "@/lib/fees";
import { formatDate } from "@/lib/membership";
import { FeeStatusBadge } from "./fee-badges";

/** Fee history on the member profile. */
export function MemberFees({ memberId, payments, error }: { memberId: string; payments: Payment[]; error?: string }) {
  const balance = payments.reduce((sum, p) => sum + p.balance, 0);
  return (
    <Card>
      <CardHeader
        title="Fees"
        icon="wallet"
        tone="warning"
        description={error ?? (balance > 0 ? `${formatInr(balance)} unpaid` : undefined)}
        action={
          <LinkButton
            href={`/fees/new?member=${encodeURIComponent(memberId)}`}
            size="sm"
            icon={<Icon name="plus" className="h-4 w-4" />}
          >
            Record payment
          </LinkButton>
        }
      />
      {error ? null : payments.length === 0 ? (
        <EmptyState icon="fees" title="No fees recorded" description="Record this member's first payment to start tracking fees." />
      ) : (
        <ul className="divide-y divide-divider">
          {payments.map((p) => (
            <li key={p.id}>
              <Link href={`/fees/${p.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 hover:bg-surface-hover">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">
                    {p.plan} · {formatDate(p.periodStart)} – {formatDate(p.periodEnd)}
                  </p>
                  <p className="tabular text-xs text-subtle">
                    {p.id} · {formatInr(p.amountPaid)} of {formatInr(p.amountDue)}
                    {p.paymentDate ? ` · ${formatDate(p.paymentDate)}` : ""}
                  </p>
                </div>
                <FeeStatusBadge status={p.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
