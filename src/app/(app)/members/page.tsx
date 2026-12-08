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
import { FilterPills } from "@/components/ui/filter-pills";
import { tableBody, tableHead, tableRow, tableTh } from "@/components/ui/table";
import { MemberAvatar } from "@/components/members/member-avatar";
import { PageHeader } from "@/components/ui/page-header";
import { requireAdmin } from "@/lib/auth/session";
import { listMembers, type Member } from "@/lib/data/members";
import { SheetsError, isSheetsConfigured } from "@/lib/google/sheets";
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
  const photo = (m: Member) => (m.photoFileId ? `/api/members/${m.id}/files/${m.photoFileId}` : null);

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

      <Card className="flex flex-col gap-3 p-4 sm:p-5 xl:flex-row xl:items-center">
        <form role="search" action="/members" className="flex flex-1 gap-2">
          {status !== "all" && <input type="hidden" name="status" value={status} />}
          <label htmlFor="q" className="sr-only">
            Search members
          </label>
          <div className="relative flex-1">
            <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
            <Input id="q" name="q" defaultValue={q} placeholder="Search by name, phone or member ID" className="pl-10" />
          </div>
          <Button type="submit" variant="secondary" className="h-11">
            Search
          </Button>
        </form>

        <FilterPills
          label="Filter by status"
          items={FILTERS.map((f) => ({
            href: href(f.value),
            label: f.label,
            count: counts[f.value],
            active: status === f.value,
            tone: f.value === "expired" ? "danger" : f.value === "expiring" ? "warning" : undefined,
          }))}
        />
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
            <thead className={tableHead}>
              <tr>
                <th scope="col" className={tableTh}>Member</th>
                <th scope="col" className={tableTh}>Phone</th>
                <th scope="col" className={tableTh}>Plan</th>
                <th scope="col" className={tableTh}>Valid until</th>
                <th scope="col" className={tableTh}>Status</th>
              </tr>
            </thead>
            <tbody className={tableBody}>
              {shown.map((m) => (
                <tr key={m.id} className={`group relative ${tableRow}`}>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <MemberAvatar id={m.id} name={m.name} photoUrl={photo(m)} />
                      <div className="min-w-0">
                        <Link href={`/members/${m.id}`} className="font-semibold after:absolute after:inset-0 group-hover:text-primary">
                          {m.name}
                        </Link>
                        <p className="tabular text-xs text-subtle">{m.id}</p>
                      </div>
                    </div>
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
          <ul className="divide-y divide-divider md:hidden">
            {shown.map((m) => (
              <li key={m.id}>
                <Link href={`/members/${m.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-surface-hover">
                  <MemberAvatar id={m.id} name={m.name} photoUrl={photo(m)} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{m.name}</p>
                    <p className="tabular text-xs text-subtle">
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
