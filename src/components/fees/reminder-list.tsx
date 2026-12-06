import Link from "next/link";
import { LinkButton } from "@/components/ui/button";
import type { FeeReminder } from "@/lib/data/payments";
import { formatInr } from "@/lib/fees";
import { formatDate } from "@/lib/membership";
import { DueBadge } from "./fee-badges";

function actionFor(r: FeeReminder) {
  return r.kind === "balance"
    ? { href: `/fees/${r.paymentId}`, label: "Collect" }
    : { href: `/fees/new?member=${encodeURIComponent(r.memberId)}`, label: "Record payment" };
}

function detail(r: FeeReminder): string {
  if (r.kind === "balance") return `Balance ${formatInr(r.amount ?? 0)} · ${r.paymentId}`;
  return `Renewal · ${r.plan}${r.amount ? ` · last fee ${formatInr(r.amount)}` : ""}`;
}

/** Fee reminders, most urgent first. `compact` is the narrow dashboard-card layout. */
export function ReminderList({ reminders, compact = false }: { reminders: FeeReminder[]; compact?: boolean }) {
  if (compact) {
    return (
      <ul className="divide-y divide-border">
        {reminders.map((r) => {
          const action = actionFor(r);
          return (
            <li key={`${r.kind}-${r.paymentId ?? r.memberId}`} className="space-y-2 px-5 py-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/members/${r.memberId}`} className="block truncate font-semibold hover:text-primary">
                    {r.memberName}
                  </Link>
                  <p className="tabular text-xs text-muted">
                    {r.kind === "balance" ? `Balance ${formatInr(r.amount ?? 0)}` : `Renewal · ${r.plan}`}
                  </p>
                </div>
                <LinkButton href={action.href} size="sm" variant={r.daysUntil <= 0 ? "primary" : "secondary"} className="shrink-0">
                  {r.kind === "balance" ? "Collect" : "Record"}
                </LinkButton>
              </div>
              <DueBadge daysUntil={r.daysUntil} />
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <ul className="divide-y divide-border">
      {reminders.map((r) => {
        const action = actionFor(r);
        return (
          <li key={`${r.kind}-${r.paymentId ?? r.memberId}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
            <div className="min-w-0 flex-1">
              <Link href={`/members/${r.memberId}`} className="font-semibold hover:text-primary">
                {r.memberName}
              </Link>
              <p className="tabular text-xs text-muted">
                {r.memberId} · {detail(r)}
              </p>
            </div>
            <span className="tabular hidden text-sm text-muted sm:block">{formatDate(r.dueDate)}</span>
            <DueBadge daysUntil={r.daysUntil} />
            <LinkButton href={action.href} size="sm" variant={r.daysUntil <= 0 ? "primary" : "secondary"}>
              {action.label}
            </LinkButton>
          </li>
        );
      })}
    </ul>
  );
}
