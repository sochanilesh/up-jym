import { cn } from "@/lib/cn";
import { CountUp } from "./count-up";
import type { IconName } from "./icon";
import { IconCircle, type IconTone } from "./icon-circle";

/**
 * A single metric. Pass `value={null}` when the number is not available
 * (e.g. data source not connected) — it renders a dash, never a fake number.
 * Whole numbers count up when they load or change.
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
  const unavailable = value === null;
  return (
    <div className="group rounded-card bg-surface p-4 transition-all duration-200 hover:-translate-y-0.5 hover:bg-surface-hover sm:p-5">
      <div className="flex items-center gap-3">
        <IconCircle icon={icon} tone={tone} size="sm" className="transition-transform duration-200 group-hover:scale-110" />
        <p className="text-sm font-medium leading-tight text-muted">{label}</p>
      </div>
      <p
        className={cn("tabular mt-4 font-display text-3xl font-bold leading-none", unavailable && "text-muted/50")}
        aria-label={unavailable ? `${label}: not available` : undefined}
      >
        {unavailable ? "—" : typeof value === "number" && Number.isInteger(value) ? <CountUp value={value} /> : value}
      </p>
      {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
    </div>
  );
}
