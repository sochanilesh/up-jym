import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./icon";

export type IconTone = "primary" | "success" | "warning" | "danger" | "info" | "accent" | "neutral";

/** Tinted badges: the tone at ~14% behind an icon in the full tone. */
const tinted: Record<IconTone, string> = {
  primary: "bg-primary/15 text-primary ring-primary/20",
  success: "bg-success/15 text-success ring-success/20",
  warning: "bg-warning/15 text-warning ring-warning/20",
  danger: "bg-danger/15 text-[#f87171] ring-danger/20",
  info: "bg-info/15 text-[#38bdf8] ring-info/20",
  accent: "bg-accent/15 text-[#a78bfa] ring-accent/20",
  neutral: "bg-white/[0.06] text-muted ring-white/10",
};

export function IconCircle({
  icon,
  tone = "primary",
  size = "md",
  className,
}: {
  icon: IconName;
  tone?: IconTone;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-xl ring-1 ring-inset",
        size === "md" ? "h-10 w-10" : "h-8 w-8",
        tinted[tone],
        className,
      )}
    >
      <Icon name={icon} className={size === "md" ? "h-5 w-5" : "h-4 w-4"} />
    </span>
  );
}
