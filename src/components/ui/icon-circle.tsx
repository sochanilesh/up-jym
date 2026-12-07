import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./icon";

export type IconTone = "primary" | "success" | "warning" | "danger" | "info" | "accent" | "neutral";

/** Solid circle backgrounds with a white icon (dark on lime), like the reference card headers. */
const solid: Record<IconTone, string> = {
  primary: "bg-primary text-primary-ink shadow-primary/30",
  success: "text-white bg-[#16a34a] shadow-[#16a34a]/30",
  warning: "text-white bg-[#f59e0b] shadow-[#f59e0b]/30",
  danger: "text-white bg-[#ef4444] shadow-[#ef4444]/30",
  info: "text-white bg-[#0ea5e9] shadow-[#0ea5e9]/30",
  accent: "text-white bg-accent shadow-accent/30",
  neutral: "text-white bg-[#3a3a3a] shadow-black/30",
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
        "grid shrink-0 place-items-center rounded-full shadow-lg",
        size === "md" ? "h-10 w-10" : "h-8 w-8",
        solid[tone],
        className,
      )}
    >
      <Icon name={icon} className={size === "md" ? "h-5 w-5" : "h-4 w-4"} />
    </span>
  );
}
