import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { IconName } from "./icon";
import { IconCircle, type IconTone } from "./icon-circle";

/** Borderless dark panel: it stands out from the page by shade only. */
export function Card({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("rounded-card bg-surface", className)} {...props} />;
}

export function CardHeader({
  title,
  description,
  action,
  icon,
  tone = "primary",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  /** Optional coloured icon circle before the title. */
  icon?: IconName;
  tone?: IconTone;
}) {
  return (
    <header className="flex items-center justify-between gap-4 px-5 pb-3 pt-5">
      <div className="flex min-w-0 items-center gap-3">
        {icon && <IconCircle icon={icon} tone={tone} />}
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
      </div>
      {action}
    </header>
  );
}

export function CardBody({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("p-5", className)} {...props} />;
}
