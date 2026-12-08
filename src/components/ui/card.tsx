import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { IconName } from "./icon";
import { IconCircle, type IconTone } from "./icon-circle";

/** Primary panel: frosted glass over the ambient background. */
export function Card({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("glass rounded-card", className)} {...props} />;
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
    <header className="flex items-center justify-between gap-4 rounded-t-card border-b border-divider bg-white/[0.025] px-5 py-4">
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

/** Bottom band matching the header: notes, "more" links or actions. */
export function CardFooter({ className, ...props }: ComponentProps<"footer">) {
  return (
    <footer
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-b-card border-t border-divider bg-white/[0.025] px-5 py-3.5 text-sm text-muted",
        className,
      )}
      {...props}
    />
  );
}
