import { Badge, type BadgeTone } from "@/components/ui/badge";
import { STATUS_LABEL, type MemberStatus } from "@/lib/membership";

const tone: Record<MemberStatus, BadgeTone> = {
  active: "success",
  expiring: "warning",
  expired: "danger",
  inactive: "neutral",
};

export function MemberStatusBadge({ status }: { status: MemberStatus }) {
  return <Badge tone={tone[status]}>{STATUS_LABEL[status]}</Badge>;
}
