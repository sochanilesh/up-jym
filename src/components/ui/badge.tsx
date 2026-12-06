import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type BadgeTone = "neutral" | "lime" | "success" | "warning" | "danger" | "info" | "accent";

const tones: Record<BadgeTone, string> = {
  neutral: "bg-surface-hover text-muted border-border",
  lime: "bg-primary/12 text-primary border-primary/30",
  success: "bg-success/12 text-success border-success/30",
  warning: "bg-warning/12 text-warning border-warning/30",
  danger: "bg-danger/12 text-danger border-danger/30",
  info: "bg-info/12 text-[#8db4ff] border-info/30",
  accent: "bg-accent/12 text-[#b9a0fb] border-accent/30",
};

/**
 * Status pill. Always pairs colour with a text label so meaning
 * never depends on colour alone.
 */
export function Badge({
  tone = "neutral",
  dot = true,
  children,
  className,
}: {
  tone?: BadgeTone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        tones[tone],
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />}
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
