import type { Metadata } from "next";
import Link from "next/link";
import { MemberStatusBadge } from "@/components/members/status-badge";
import { SheetsUnavailable } from "@/components/members/sheets-unavailable";
import { Alert } from "@/components/ui/alert";
import { Button, LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { requireAdmin } from "@/lib/auth/session";
import { listMembers, type Member } from "@/lib/data/members";
import { SheetsError, isSheetsConfigured } from "@/lib/google/sheets";
import { cn } from "@/lib/cn";
import { formatDate, formatPhone, memberMatches, type MemberStatus } from "@/lib/membership";

export const metadata: Metadata = { title: "Members" };

const FILTERS: { value: "all" | MemberStatus; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "expiring", label: "Expiring soon" },
  { value: "expired", label: "Expired" },
  { value: "inactive", label: "Inactive" },
];

export default async function MembersPage(props: PageProps<"/members">) {
  await requireAdmin();
  const sp = await props.searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 60);
  const statusParam = typeof sp.status === "string" ? sp.status : "all";
  const status = FILTERS.some((f) => f.value === statusParam) ? (statusParam as (typeof FILTERS)[number]["value"]) : "all";
  const deleted = typeof sp.deleted === "string" ? sp.deleted : null;

  const header = (
    <PageHeader
      title="Members"
      description="Add, search and manage member records."
      actions={
        <LinkButton href="/members/new" icon={<Icon name="plus" className="h-4 w-4" />}>
          Add member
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

  let members: Member[];
  try {
    members = await listMembers();
  } catch (err) {
    return (
      <div className="space-y-6">
        {header}
        <SheetsUnavailable error={err instanceof SheetsError ? err.message : "Unexpected error."} />
      </div>
    );
  }

  const searched = members.filter((m) => memberMatches(m, q));
  const counts = Object.fromEntries(
    FILTERS.map((f) => [f.value, f.value === "all" ? searched.length : searched.filter((m) => m.status === f.value).length]),
  ) as Record<(typeof FILTERS)[number]["value"], number>;
  const shown = status === "all" ? searched : searched.filter((m) => m.status === status);

  const href = (s: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (s !== "all") p.set("status", s);
    const qs = p.toString();
    return qs ? `/members?${qs}` : "/members";
  };

  return (
    <div className="space-y-6">
      {header}

      {deleted && <Alert tone="success">Member {deleted} was deleted.</Alert>}

      <Card className="space-y-4 p-4 sm:p-5">
        <form role="search" action="/members" className="flex gap-2">
          {status !== "all" && <input type="hidden" name="status" value={status} />}
          <label htmlFor="q" className="sr-only">
            Search members
          </label>
          <div className="relative flex-1">
            <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input id="q" name="q" defaultValue={q} placeholder="Search by name, phone or member ID" className="pl-10" />
          </div>
          <Button type="submit" variant="secondary" className="h-11">
            Search
          </Button>
        </form>

        <nav aria-label="Filter by status" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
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
      </Card>

      {shown.length === 0 ? (
        <Card>
          <EmptyState
            icon="members"
            className="py-14"
            title={members.length === 0 ? "No members yet" : "No members match"}
            description={
              members.length === 0
                ? "Add your first member to get started. Their record is saved to the Members tab in Google Sheets."
                : "Try a different name, phone number or member ID, or clear the filters."
            }
            action={
              members.length === 0 ? (
                <LinkButton href="/members/new" icon={<Icon name="plus" className="h-4 w-4" />}>
                  Add member
                </LinkButton>
              ) : (
                <LinkButton href="/members" variant="secondary">
                  Clear search
                </LinkButton>
              )
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {/* Desktop / tablet table */}
          <table className="hidden w-full text-left text-sm md:table">
            <thead className="border-b border-border text-xs uppercase tracking-wide text-muted">
              <tr>
                <th scope="col" className="px-5 py-3 font-semibold">Member</th>
                <th scope="col" className="px-5 py-3 font-semibold">Phone</th>
                <th scope="col" className="px-5 py-3 font-semibold">Plan</th>
                <th scope="col" className="px-5 py-3 font-semibold">Valid until</th>
                <th scope="col" className="px-5 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map((m) => (
                <tr key={m.id} className="group relative transition-colors hover:bg-surface-hover">
                  <td className="px-5 py-3.5">
                    <Link href={`/members/${m.id}`} className="font-semibold after:absolute after:inset-0">
                      {m.name}
                    </Link>
                    <p className="tabular text-xs text-muted">{m.id}</p>
                  </td>
                  <td className="tabular px-5 py-3.5 text-muted">{formatPhone(m.phone)}</td>
                  <td className="px-5 py-3.5">{m.plan}</td>
                  <td className="tabular px-5 py-3.5">{formatDate(m.expiryDate)}</td>
                  <td className="px-5 py-3.5">
                    <MemberStatusBadge status={m.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Mobile list */}
          <ul className="divide-y divide-border md:hidden">
            {shown.map((m) => (
              <li key={m.id}>
                <Link href={`/members/${m.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-surface-hover">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{m.name}</p>
                    <p className="tabular text-xs text-muted">
                      {m.id} · {formatPhone(m.phone)}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {m.plan} · until <span className="tabular">{formatDate(m.expiryDate)}</span>
                    </p>
                  </div>
                  <MemberStatusBadge status={m.status} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
