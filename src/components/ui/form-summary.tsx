import type { CSSProperties, ReactNode } from "react";

/**
 * Sticky glass side panel for forms: a live preview of what will be saved,
 * with the form's actions at the bottom. Stacks under the form on small screens.
 */
export function FormSummary({
  title,
  heading,
  rows,
  footer,
  note,
}: {
  title: string;
  /** Top block, e.g. avatar + name. */
  heading?: ReactNode;
  rows: [label: string, value: ReactNode][];
  /** Save / Cancel buttons. */
  footer: ReactNode;
  note?: ReactNode;
}) {
  return (
    <aside
      className="glass card-wash rounded-card p-5 xl:sticky xl:top-8"
      style={{ "--wash": "#a3e635" } as CSSProperties}
      aria-label={title}
    >
      <p className="text-xs font-semibold uppercase tracking-wider text-subtle">{title}</p>
      {heading && <div className="mt-4">{heading}</div>}
      <dl className="mt-4 divide-y divide-divider rounded-control border border-border bg-white/[0.02]">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
            <dt className="text-muted">{label}</dt>
            <dd className="tabular min-w-0 truncate text-right font-medium text-text">{value}</dd>
          </div>
        ))}
      </dl>
      {note && <p className="mt-3 text-xs text-subtle">{note}</p>}
      <div className="mt-5 flex flex-col gap-2">{footer}</div>
    </aside>
  );
}
