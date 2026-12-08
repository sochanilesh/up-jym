import Link from "next/link";
import { checkOutAction, deleteVisitAction } from "@/app/(app)/attendance/actions";
import { Badge } from "@/components/ui/badge";
import type { Visit } from "@/lib/data/attendance";
import { formatDuration, formatTime, minutesBetween, nowTime } from "@/lib/time";
import { AttendanceButton } from "./attendance-button";

/**
 * Visits as rows: who, in → out, how long. `today` lets open visits from
 * today be checked out; open visits from earlier days show "No check-out".
 */
export function VisitList({
  visits,
  today,
  returnTo,
  allowRemove = false,
  compact = false,
}: {
  visits: Visit[];
  today: string;
  returnTo: string;
  allowRemove?: boolean;
  compact?: boolean;
}) {
  const now = nowTime();
  return (
    <ul className="divide-y divide-divider">
      {visits.map((v) => {
        const open = !v.checkOut;
        const openToday = open && v.date === today;
        const soFar = openToday ? minutesBetween(v.checkIn, now) : null;
        return (
          <li key={v.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 transition-colors hover:bg-surface-hover">
            <div className="min-w-0 flex-1">
              <Link href={`/members/${v.memberId}`} className="block truncate font-semibold hover:text-primary">
                {v.memberName}
              </Link>
              <p className="tabular text-xs text-subtle">
                {formatTime(v.checkIn)} → {open ? (openToday ? "inside" : "no check-out") : formatTime(v.checkOut)}
                {!compact && <> · {v.memberId}</>}
                {open ? (soFar !== null && soFar >= 0 ? ` · ${formatDuration(soFar)} so far` : "") : ` · ${formatDuration(v.durationMin)}`}
              </p>
            </div>
            {openToday ? (
              <>
                {!compact && <Badge tone="success">Inside</Badge>}
                <AttendanceButton
                  action={checkOutAction.bind(null, v.id)}
                  returnTo={returnTo}
                  label="Check out"
                  pendingLabel="Saving…"
                  icon="doorOut"
                  variant="softDanger"
                />
              </>
            ) : open ? (
              <Badge tone="neutral">No check-out</Badge>
            ) : null}
            {allowRemove && (
              <AttendanceButton
                action={deleteVisitAction.bind(null, v.id)}
                returnTo={returnTo}
                label="Remove"
                pendingLabel="Removing…"
                variant="ghost"
                confirm="Remove visit"
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
