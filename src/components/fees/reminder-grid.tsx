import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { MemberAvatar } from "@/components/members/member-avatar";
import type { FeeReminder } from "@/lib/data/payments";
import { dueLabel, formatInr } from "@/lib/fees";
import { formatDate } from "@/lib/membership";

/**
 * Dashboard fee reminders as a card grid: who owes, how much, how late,
 * and a full-width "Collect fee" button. Overdue is red, everything else amber.
 */
export function ReminderGrid({
  reminders,
  photos,
}: {
  reminders: FeeReminder[];
  /** Member ID → auth-checked photo URL. */
  photos: Record<string, string | null>;
}) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {reminders.map((r) => {
        const href = r.kind === "balance" ? `/fees/${r.paymentId}` : `/fees/new?member=${encodeURIComponent(r.memberId)}`;
        return (
          <li
            key={`${r.kind}-${r.paymentId ?? r.memberId}`}
            className="flex flex-col rounded-card border border-white/[0.07] bg-white/[0.03] p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.05)] transition-colors hover:border-white/[0.14] hover:bg-white/[0.06]"
          >
            <div className="flex items-start gap-3">
              <MemberAvatar id={r.memberId} name={r.memberName} photoUrl={photos[r.memberId] ?? null} size="lg" />
              <div className="min-w-0 flex-1">
                <Link href={`/members/${r.memberId}`} className="block truncate font-semibold text-text hover:text-primary">
                  {r.memberName}
                </Link>
                <p className="tabular truncate text-xs text-subtle">
                  {r.memberId} · {r.kind === "balance" ? r.paymentId : `Renewal · ${r.plan}`}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-muted">{r.kind === "balance" ? "Balance" : "Last fee"}</p>
                <p className="tabular text-lg font-bold leading-tight text-text">
                  {r.amount !== null ? formatInr(r.amount) : "—"}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <Badge tone={r.daysUntil < 0 ? "danger" : "warning"}>{dueLabel(r.daysUntil)}</Badge>
                <span className="tabular text-[11px] text-subtle">{formatDate(r.dueDate)}</span>
              </div>
            </div>

            <LinkButton
              href={href}
              className="mt-4 w-full bg-primary font-bold text-primary-ink shadow-lg shadow-primary/15 hover:bg-primary-hover"
            >
              Collect fee
            </LinkButton>
          </li>
        );
      })}
    </ul>
  );
}
