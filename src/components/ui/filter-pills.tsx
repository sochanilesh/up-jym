import Link from "next/link";
import { cn } from "@/lib/cn";

/**
 * Segmented filter pills (link version), matching the dashboard's member
 * filters: the selected pill is light with dark text.
 */
export function FilterPills({
  label,
  items,
}: {
  /** Accessible name, e.g. "Filter by status". */
  label: string;
  items: { href: string; label: string; count?: number; active: boolean; tone?: "danger" | "warning" }[];
}) {
  return (
    <nav
      aria-label={label}
      className="flex max-w-full gap-1 overflow-x-auto rounded-full border border-border bg-surface-hover p-1"
    >
      {items.map((f) => (
        <Link
          key={f.href + f.label}
          href={f.href}
          aria-current={f.active ? "page" : undefined}
          className={cn(
            "tabular shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
            f.active ? "bg-text text-primary-ink shadow-sm" : "text-muted hover:bg-surface-raised hover:text-text",
            !f.active && f.tone === "danger" && f.count ? "text-[#f87171]" : "",
            !f.active && f.tone === "warning" && f.count ? "text-warning" : "",
          )}
        >
          {f.label}
          {f.count !== undefined && ` (${f.count})`}
        </Link>
      ))}
    </nav>
  );
}
