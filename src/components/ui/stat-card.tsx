import { KpiCard } from "@/components/dashboard/kpi-card";
import type { IconName } from "./icon";
import type { IconTone } from "./icon-circle";

/**
 * A single metric, in the dashboard's KPI-card style. Pass `value={null}` when
 * the number is not available — it renders a dash, never a fake number.
 */
export function StatCard({
  label,
  value,
  icon,
  tone = "primary",
  hint,
}: {
  label: string;
  value: number | string | null;
  icon: IconName;
  tone?: IconTone;
  hint?: string;
}) {
  return <KpiCard label={label} value={value} icon={icon} tone={tone} sub={hint} />;
}
