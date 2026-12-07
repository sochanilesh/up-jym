import type { Metadata } from "next";
import Link from "next/link";
import { FeeStatusBadge } from "@/components/fees/fee-badges";
import { ReminderList } from "@/components/fees/reminder-list";
import { SheetsUnavailable } from "@/components/members/sheets-unavailable";
import { Alert } from "@/components/ui/alert";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { requireAdmin } from "@/lib/auth/session";
import { listMembers } from "@/lib/data/members";
import { buildReminders, listPayments, type FeeReminder, type Payment } from "@/lib/data/payments";
import { REMINDER_WINDOW_DAYS, formatInr, type FeeStatus } from "@/lib/fees";
import { SheetsError, isSheetsConfigured } from "@/lib/google/sheets";
import { cn } from "@/lib/cn";
import { formatDate, todayIso } from "@/lib/membership";

export const metadata: Metadata = { title: "Fees" };

const FILTERS: { value: "all" | FeeStatus; label: string }[] = [
  { value: "all", label: "All" },
  { value: "paid", label: "Paid" },
  { value: "partial", label: "Partially paid" },
  { value: "pending", label: "Pending" },
];

const PAGE_SIZE = 50;

function matches(p: Payment, q: string): boolean {
  if (!q) return true;
  const needle = q.toLowerCase();
  return p.memberName.toLowerCase().includes(needle) || p.memberId.toLowerCase().includes(needle) || p.id.toLowerCase().includes(needle);
}

function period(p: Payment): string {
  return p.periodStart ? `${formatDate(p.periodStart)} – ${formatDate(p.periodEnd)}` : "—";
}

export default async function FeesPage(props: PageProps<"/fees">) {
  await requireAdmin();
  const sp = await props.searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 60);
  const statusParam = typeof sp.status === "string" ? sp.status : "all";
  const status = FILTERS.some((f) => f.value === statusParam) ? (statusParam as (typeof FILTERS)[number]["value"]) : "all";
  const deleted = typeof sp.deleted === "string" ? sp.deleted : null;

  const header = (
    <PageHeader
      title="Fees"
      description="Record payments and track pending, partial and overdue fees."
      actions={
        <LinkButton href="/fees/new" icon={<Icon name="plus" className="h-4 w-4" />}>
          Record payment
        </LinkButton>
      }
    />
  );

  if (!isSheetsConfigured()) {
    return (
      <div className="space-y-6">
        {header}
        <SheetsUnavailable />
      </div>
    );
  }

  let payments: Payment[];
  let reminders: FeeReminder[];
  let currentName: Map<string, string>;
  try {
    const [members, all] = await Promise.all([listMembers(), listPayments()]);
    // Show members' current names (they may have been edited since the fee was recorded).
    currentName = new Map(members.map((m) => [m.id, m.name]));
    payments = all.map((p) => ({ ...p, memberName: currentName.get(p.memberId) ?? p.memberName }));
    reminders = buildReminders(members, all, todayIso());
  } catch (err) {
    return (
      <div className="space-y-6">
        {header}
        <SheetsUnavailable error={err instanceof SheetsError ? err.message : "Unexpected error."} />
      </div>
    );
  }

  const dueToday = reminders.filter((r) => r.daysUntil === 0).length;
  const overdue = reminders.filter((r) => r.daysUntil < 0).length;
  const upcoming = reminders.filter((r) => r.daysUntil > 0).length;
  const outstanding = payments.reduce((sum, p) => sum + p.balance, 0);

  const searched = payments.filter((p) => matches(p, q));
  const counts = Object.fromEntries(
    FILTERS.map((f) => [f.value, f.value === "all" ? searched.length : searched.filter((p) => p.status === f.value).length]),
  ) as Record<(typeof FILTERS)[number]["value"], number>;
  const filtered = status === "all" ? searched : searched.filter((p) => p.status === status);
  const shown = filtered.slice(0, PAGE_SIZE);

  const href = (s: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (s !== "all") p.set("status", s);
    const qs = p.toString();
    return qs ? `/fees?${qs}` : "/fees";
  };

  return (
    <div className="space-y-6">
      {header}

      {deleted && <Alert tone="success">Payment record {deleted} was deleted.</Alert>}

      <section aria-label="Fee summary" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Due today" value={dueToday} icon="wallet" tone="warning" />
        <StatCard label="Overdue" value={overdue} icon="alert" tone="danger" />
        <StatCard label={`Due in next ${REMINDER_WINDOW_DAYS} days`} value={upcoming} icon="clock" tone="info" />
        <StatCard label="Unpaid balances" value={formatInr(outstanding)} icon="fees" tone="primary" />
      </section>

      <Card>
        <CardHeader
          title="Reminders"
          description={`Overdue fees, fees due today and renewals in the next ${REMINDER_WINDOW_DAYS} days. Inactive members are not included.`}
        />
        {reminders.length === 0 ? (
          <EmptyState icon="check" title="All caught up" description="No fees are overdue or due in the next week." />
        ) : (
          <ReminderList reminders={reminders} />
        )}
      </Card>

      <Card>
        <CardHeader title="Payment records" description="Every fee recorded, newest first." />
        <div className="space-y-4 border-b border-border p-4 sm:p-5">
          <form role="search" action="/fees" className="flex gap-2">
            {status !== "all" && <input type="hidden" name="status" value={status} />}
            <label htmlFor="q" className="sr-only">
              Search payments
            </label>
            <div className="relative flex-1">
              <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input id="q" name="q" defaultValue={q} placeholder="Search by member name, member ID or payment ID" className="pl-10" />
            </div>
            <Button type="submit" variant="secondary" className="h-11">
              Search
            </Button>
          </form>
          <nav aria-label="Filter by payment status" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {FILTERS.map((f) => (
              <Link
                key={f.value}
                href={href(f.value)}
                aria-current={status === f.value ? "page" : undefined}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
                  status === f.value
                    ? "border-primary bg-primary text-primary-ink"
                    : "border-border text-muted hover:bg-surface-hover hover:text-text",
                )}
              >
                {f.label}
                <span className="tabular text-xs opacity-80">{counts[f.value]}</span>
              </Link>
            ))}
          </nav>
        </div>

        {shown.length === 0 ? (
          <EmptyState
            icon="fees"
            className="py-14"
            title={payments.length === 0 ? "No payments recorded yet" : "No payments match"}
            description={
              payments.length === 0
                ? "Record a member's fee to start tracking. Each record is saved to the Payments tab in Google Sheets."
                : "Try a different name or ID, or clear the filters."
            }
            action={
              payments.length === 0 ? (
                <LinkButton href="/fees/new" icon={<Icon name="plus" className="h-4 w-4" />}>
                  Record payment
                </LinkButton>
              ) : (
                <LinkButton href="/fees" variant="secondary">
                  Clear search
                </LinkButton>
              )
            }
          />
        ) : (
          <>
            <table className="hidden w-full text-left text-sm md:table">
              <thead className="border-b border-border text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">Member</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Period</th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">Fee</th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">Paid</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shown.map((p) => (
                  <tr key={p.id} className="relative transition-colors hover:bg-surface-hover">
                    <td className="px-5 py-3.5">
                      <Link href={`/fees/${p.id}`} className="font-semibold after:absolute after:inset-0">
                        {p.memberName}
                      </Link>
                      <p className="tabular text-xs text-muted">
                        {p.id} · {p.memberId}
                        {!currentName.has(p.memberId) && " · member deleted"}
                      </p>
                    </td>
                    <td className="tabular px-5 py-3.5 text-muted">
                      {period(p)}
                      <span className="block text-xs">{p.plan}</span>
                    </td>
                    <td className="tabular px-5 py-3.5 text-right">{formatInr(p.amountDue)}</td>
                    <td className="tabular px-5 py-3.5 text-right">
                      {formatInr(p.amountPaid)}
                      {p.paymentDate && <span className="block text-xs text-muted">{formatDate(p.paymentDate)}</span>}
                    </td>
                    <td className="px-5 py-3.5">
                      <FeeStatusBadge status={p.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="divide-y divide-border md:hidden">
              {shown.map((p) => (
                <li key={p.id}>
                  <Link href={`/fees/${p.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-surface-hover">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{p.memberName}</p>
                      <p className="tabular text-xs text-muted">
                        {p.id} · {p.plan}
                      </p>
                      <p className="tabular mt-0.5 text-xs text-muted">
                        {formatInr(p.amountPaid)} of {formatInr(p.amountDue)}
                      </p>
                    </div>
                    <FeeStatusBadge status={p.status} />
                  </Link>
                </li>
              ))}
            </ul>
            {filtered.length > shown.length && (
              <p className="border-t border-border px-5 py-3 text-center text-xs text-muted">
                Showing the latest {shown.length} of {filtered.length}. Search to find older records.
              </p>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
