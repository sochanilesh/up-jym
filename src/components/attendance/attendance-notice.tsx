import { Alert } from "@/components/ui/alert";
import type { Member } from "@/lib/data/members";
import { formatDate } from "@/lib/membership";
import { formatTime } from "@/lib/time";

const TIME = /^\d{1,2}:\d{2}$/;

/**
 * Result of the last check-in / check-out, read from the URL
 * (?notice=in&m=BFG-0001&t=18:05). Text is built here from known codes,
 * never echoed from the URL.
 */
export function AttendanceNotice({
  params,
  members,
}: {
  params: Record<string, string | string[] | undefined>;
  members: Member[];
}) {
  const notice = typeof params.notice === "string" ? params.notice : "";
  const memberId = typeof params.m === "string" ? params.m : "";
  const t = typeof params.t === "string" && TIME.test(params.t) ? formatTime(params.t) : "";
  const member = members.find((m) => m.id === memberId);
  const name = member?.name ?? "The member";

  switch (notice) {
    case "in":
      return member?.status === "expired" ? (
        <Alert tone="warning" title={`${name} checked in at ${t}`}>
          Their membership expired on {formatDate(member.expiryDate)}. Collect the renewal fee on the Fees page.
        </Alert>
      ) : (
        <Alert tone="success">
          {name} checked in at {t}.
        </Alert>
      );
    case "inside":
      return (
        <Alert tone="warning">
          {name} is already checked in (since {t}). Check them out before checking in again.
        </Alert>
      );
    case "out":
      return <Alert tone="success">{name} checked out at {t}.</Alert>;
    case "already_out":
      return <Alert tone="info">{name} was already checked out at {t}.</Alert>;
    case "removed":
      return <Alert tone="success">The visit for {name} was removed.</Alert>;
    default:
      return null;
  }
}
