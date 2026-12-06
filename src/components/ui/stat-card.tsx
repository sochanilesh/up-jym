import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./icon";

type Tone = "lime" | "success" | "warning" | "danger" | "info" | "accent";

const toneClasses: Record<Tone, string> = {
  lime: "text-primary bg-primary/10",
  success: "text-success bg-success/10",
  warning: "text-warning bg-warning/10",
  danger: "text-danger bg-danger/10",
  info: "text-[#8db4ff] bg-info/10",
  accent: "text-[#b9a0fb] bg-accent/10",
};

/**
 * A single metric. Pass `value={null}` when the number is not available
 * (e.g. data source not connected) — it renders a dash, never a fake number.
 */
export function StatCard({
  label,
  value,
  icon,
  tone = "lime",
  hint,
}: {
  label: string;
  value: number | string | null;
  icon: IconName;
  tone?: Tone;
  hint?: string;
}) {
  const unavailable = value === null;
  return (
    <div className="rounded-card border border-border bg-surface p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-muted">{label}</p>
        <span className={cn("grid h-9 w-9 place-items-center rounded-lg", toneClasses[tone])}>
          <Icon name={icon} className="h-[18px] w-[18px]" />
        </span>
      </div>
      <p
        className={cn(
          "tabular mt-3 font-display text-4xl font-bold leading-none",
          unavailable && "text-muted/50",
        )}
        aria-label={unavailable ? `${label}: not available` : undefined}
      >
        {unavailable ? "—" : value}
      </p>
      {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
    </div>
  );
}
