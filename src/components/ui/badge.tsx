import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type BadgeTone = "neutral" | "primary" | "success" | "warning" | "danger" | "info" | "accent";

const tones: Record<BadgeTone, string> = {
  neutral: "bg-white/[0.05] text-muted ring-1 ring-inset ring-white/[0.06]",
  primary: "bg-primary/15 text-primary",
  success: "bg-success/15 text-success",
  warning: "bg-warning/15 text-warning",
  danger: "bg-danger/15 text-[#f87171]",
  info: "bg-info/15 text-[#7dd3fc]",
  accent: "bg-accent/15 text-[#b9a0fb]",
};

/**
 * Status pill. Always pairs colour with a text label so meaning
 * never depends on colour alone.
 */
export function Badge({
  tone = "neutral",
  dot = true,
  pulse = false,
  children,
  className,
}: {
  tone?: BadgeTone;
  dot?: boolean;
  /** Animated "live" dot, e.g. for members inside the gym now. */
  pulse?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        tones[tone],
        className,
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full bg-current", pulse && "live-dot")} aria-hidden />}
      {children}
    </span>
  );
}

/** Canonical membership status → badge mapping, shared across modules. */
export const membershipStatusTone = {
  active: "success",
  expired: "danger",
  inactive: "neutral",
  due: "warning",
} as const satisfies Record<string, BadgeTone>;
