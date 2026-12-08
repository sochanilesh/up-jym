import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { CountUp } from "@/components/ui/count-up";
import type { IconName } from "@/components/ui/icon";
import { IconCircle, type IconTone } from "@/components/ui/icon-circle";

const WASH: Record<IconTone, string> = {
  primary: "#a3e635",
  success: "#10b981",
  warning: "#f59e0b",
  danger: "#ef4444",
  info: "#0ea5e9",
  accent: "#8b5cf6",
  neutral: "transparent",
};

/**
 * Dashboard metric with an optional micro-chart. `value={null}` shows a dash
 * (data unavailable), never a made-up number.
 */
export function KpiCard({
  label,
  value,
  icon,
  tone,
  sub,
  badge,
  chart,
  aside,
}: {
  label: string;
  value: number | string | null;
  icon: IconName;
  tone: IconTone;
  /** Short line under the number. */
  sub?: ReactNode;
  /** Top-right corner, e.g. a Live pill. */
  badge?: ReactNode;
  /** Full-width chart along the bottom. */
  chart?: ReactNode;
  /** Small chart beside the number (e.g. a ring). */
  aside?: ReactNode;
}) {
  const unavailable = value === null;
  return (
    <div
      className={cn(
        "glass card-wash group flex flex-col rounded-card p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-white/[0.16] hover:bg-[rgb(24_30_42/0.62)] sm:p-5",
        chart ? "min-h-[168px]" : undefined,
      )}
      style={{ "--wash": WASH[tone] } as CSSProperties}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <IconCircle icon={icon} tone={tone} size="sm" className="transition-transform duration-200 group-hover:scale-110" />
          <p className="truncate text-sm font-medium leading-tight text-muted">{label}</p>
        </div>
        {badge}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p
            className={cn("tabular font-display text-3xl font-bold leading-none text-text", unavailable && "text-subtle")}
            aria-label={unavailable ? `${label}: not available` : undefined}
          >
            {unavailable ? "—" : typeof value === "number" && Number.isInteger(value) ? <CountUp value={value} /> : value}
          </p>
          {sub && <div className="tabular mt-2 text-xs text-subtle">{sub}</div>}
        </div>
        {aside}
      </div>

      {chart && <div className="-mx-1 mt-auto pt-3">{chart}</div>}
    </div>
  );
}

/** Pulsing "• Live" pill. */
export function LivePill({ tone = "success", children = "Live" }: { tone?: "success" | "accent"; children?: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
        tone === "accent" ? "bg-accent/15 text-[#a78bfa]" : "bg-success/15 text-success",
      )}
    >
      <span className="live-dot h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {children}
    </span>
  );
}
