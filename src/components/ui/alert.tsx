import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./icon";

type Tone = "info" | "success" | "warning" | "danger";

const tones: Record<Tone, { box: string; icon: IconName }> = {
  info: { box: "border-info/30 bg-info/10 text-[#bae6fd]", icon: "info" },
  success: { box: "border-success/30 bg-success/10 text-[#b5f0cb]", icon: "check" },
  warning: { box: "border-warning/30 bg-warning/10 text-[#fbd99b]", icon: "alert" },
  danger: { box: "border-danger/30 bg-danger/10 text-[#fbb4b4]", icon: "alert" },
};

export function Alert({
  tone = "info",
  title,
  children,
  action,
  className,
}: {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const t = tones[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("flex flex-col gap-3 rounded-card border px-4 py-3 text-sm backdrop-blur-md sm:flex-row sm:items-center", t.box, className)}
    >
      <div className="flex flex-1 gap-3">
        <Icon name={t.icon} className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          {title && <p className="font-semibold text-text">{title}</p>}
          {children && <div className={title ? "mt-0.5" : undefined}>{children}</div>}
        </div>
      </div>
      {action && <div className="shrink-0 pl-7 sm:pl-0">{action}</div>}
    </div>
  );
}
