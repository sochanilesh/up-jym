import { Badge, type BadgeTone } from "@/components/ui/badge";
import { FEE_STATUS_LABEL, dueLabel, type FeeStatus } from "@/lib/fees";

const statusTone: Record<FeeStatus, BadgeTone> = {
  paid: "success",
  partial: "info",
  pending: "warning",
};

export function FeeStatusBadge({ status }: { status: FeeStatus }) {
  return <Badge tone={statusTone[status]}>{FEE_STATUS_LABEL[status]}</Badge>;
}

/** Overdue → red, due today → amber, upcoming → blue. */
export function DueBadge({ daysUntil }: { daysUntil: number }) {
  const tone: BadgeTone = daysUntil < 0 ? "danger" : daysUntil === 0 ? "warning" : "info";
  return <Badge tone={tone}>{dueLabel(daysUntil)}</Badge>;
}
