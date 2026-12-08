import { checkInAction, checkOutAction } from "@/app/(app)/attendance/actions";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { Visit } from "@/lib/data/attendance";
import type { Member } from "@/lib/data/members";
import { formatDate } from "@/lib/membership";
import { formatDuration, formatTime } from "@/lib/time";
import { AttendanceButton } from "./attendance-button";

const SHOWN = 8;

/** Recent visits on the member profile, with a quick check-in / check-out. */
export function MemberAttendance({
  member,
  visits,
  today,
  error,
}: {
  member: Member;
  /** This member's visits, newest first. */
  visits: Visit[];
  today: string;
  error?: string;
}) {
  const inside = visits.find((v) => v.date === today && !v.checkOut);
  const month = today.slice(0, 7);
  const thisMonth = visits.filter((v) => v.date.startsWith(month)).length;
  const returnTo = `/members/${member.id}`;

  const action = error ? null : inside ? (
    <AttendanceButton
      action={checkOutAction.bind(null, inside.id)}
      returnTo={returnTo}
      label="Check out"
      pendingLabel="Saving…"
      icon="doorOut"
      variant="softDanger"
    />
  ) : member.manualStatus === "inactive" ? null : (
    <AttendanceButton action={checkInAction.bind(null, member.id)} returnTo={returnTo} label="Check in" pendingLabel="Saving…" icon="doorIn" variant="soft" />
  );

  return (
    <Card>
      <CardHeader
        title="Attendance"
        icon="attendance"
        tone="info"
        description={
          error ??
          (inside
            ? `Inside now, since ${formatTime(inside.checkIn)} · ${thisMonth} visit${thisMonth === 1 ? "" : "s"} this month`
            : `${thisMonth} visit${thisMonth === 1 ? "" : "s"} this month`)
        }
        action={action}
      />
      {error ? null : visits.length === 0 ? (
        <EmptyState icon="attendance" title="No visits yet" description="Check-ins for this member will appear here." />
      ) : (
        <ul className="divide-y divide-divider">
          {visits.slice(0, SHOWN).map((v) => (
            <li key={v.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
              <span className="font-medium">{formatDate(v.date)}</span>
              <span className="tabular text-muted">
                {formatTime(v.checkIn)} → {v.checkOut ? formatTime(v.checkOut) : v.date === today ? "inside" : "no check-out"}
                {v.checkOut && ` · ${formatDuration(v.durationMin)}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
