"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition, type KeyboardEvent, type ReactNode } from "react";
import { checkInAction, checkOutAction } from "@/app/(app)/attendance/actions";
import { AttendanceButton } from "@/components/attendance/attendance-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { MemberAvatar } from "@/components/members/member-avatar";
import { cn } from "@/lib/cn";
import { formatPhone, memberMatches, type MemberStatus } from "@/lib/membership";
import { formatDuration, formatTime } from "@/lib/time";
import { hhmmToMinutes, useGymMinutes } from "@/lib/use-gym-clock";

/** One member's row: only what the front desk needs (no address or documents). */
export type TodayMember = {
  id: string;
  name: string;
  phone: string;
  status: MemberStatus;
  inactive: boolean;
  /** Auth-checked photo URL, if the member has a photo. */
  photoUrl: string | null;
  /** Today's latest visit (the open one if the member is inside). */
  visitId: string | null;
  checkIn: string | null;
  checkOut: string | null;
  durationMin: number | null;
  visitsToday: number;
};

type Presence = "inside" | "out" | "absent";
type SortKey = "name" | "phone" | "presence" | "checkIn" | "checkOut" | "duration";
type Filter = "all" | Presence | "overdue";

const PAGE = 25;

const presenceOf = (m: TodayMember): Presence => (!m.visitId ? "absent" : m.checkOut ? "out" : "inside");

const PRESENCE: Record<Presence, { label: string; tone: "success" | "info" | "neutral"; rank: number }> = {
  inside: { label: "In gym", tone: "success", rank: 0 },
  out: { label: "Checked out", tone: "info", rank: 1 },
  absent: { label: "Not checked in", tone: "neutral", rank: 2 },
};

/** Value used for sorting; null always sorts last. */
function sortValue(m: TodayMember, key: SortKey): string | number | null {
  switch (key) {
    case "name":
      return m.name.toLowerCase();
    case "phone":
      return m.phone || null;
    case "presence":
      return PRESENCE[presenceOf(m)].rank;
    case "checkIn":
      return m.checkIn;
    case "checkOut":
      return m.checkOut;
    case "duration":
      return m.durationMin;
  }
}

/**
 * Today's members table for the dashboard: every member with today's
 * check-in/out and a one-click Check in / Check out. Search, filter and sort
 * run in the browser; saving goes through the attendance Server Actions.
 */
export function TodayMembers({
  members,
  returnTo,
  resetKey,
  timeZone,
  highlightId,
  overdueIds = [],
}: {
  members: TodayMember[];
  /** Members with an overdue fee, for the "Overdue" filter. */
  overdueIds?: string[];
  returnTo: string;
  /** Gym time zone, for the live "time in gym" timers. */
  timeZone: string;
  /** Member just checked in/out: their row glows briefly. */
  highlightId?: string;
  /** Changes after each check-in/out; clears the search box for the next member. */
  resetKey: string;
}) {
  const router = useRouter();
  const nowMin = useGymMinutes(timeZone);
  const [refreshing, startRefresh] = useTransition();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "name", dir: 1 });
  const [limit, setLimit] = useState(PAGE);
  const [lastReset, setLastReset] = useState(resetKey);
  const bodyRef = useRef<HTMLTableSectionElement>(null);

  // Clear the search after a check-in/out (React's "adjust state on prop change" pattern).
  if (resetKey !== lastReset) {
    setLastReset(resetKey);
    setQ("");
    setLimit(PAGE);
  }

  const query = q.trim();
  const overdue = useMemo(() => new Set(overdueIds), [overdueIds]);
  const counts = useMemo(() => {
    const c = { inside: 0, out: 0, absent: 0, overdue: 0 };
    for (const m of members) {
      c[presenceOf(m)]++;
      if (overdue.has(m.id)) c.overdue++;
    }
    return c;
  }, [members, overdue]);

  const rows = useMemo(() => {
    const list = members.filter(
      (m) =>
        (filter === "all" || (filter === "overdue" ? overdue.has(m.id) : presenceOf(m) === filter)) &&
        (!query || memberMatches(m, query)),
    );
    return list.sort((a, b) => {
      const va = sortValue(a, sort.key);
      const vb = sortValue(b, sort.key);
      if (va === vb) return a.name.localeCompare(b.name);
      if (va === null) return 1;
      if (vb === null) return -1;
      return (va < vb ? -1 : 1) * sort.dir;
    });
  }, [members, filter, query, sort, overdue]);

  const shown = rows.slice(0, limit);

  function toggleSort(key: SortKey) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: 1 }));
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") setQ("");
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (rows.length !== 1) return;
    bodyRef.current?.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
  }

  const one = query && rows.length === 1 ? rows[0] : null;

  return (
    <div>
      {/* Toolbar: search left, segmented filters + refresh right */}
      <div className="flex flex-wrap items-center gap-2 px-5 pt-4">
        <div className="relative min-w-0 flex-1 basis-64">
          <label htmlFor="today-search" className="sr-only">
            Search members
          </label>
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
          <Input
            id="today-search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(PAGE);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search name, phone or member ID"
            autoComplete="off"
            className="pl-10"
          />
        </div>
        <div className="flex max-w-full items-center gap-2">
          <div
            role="group"
            aria-label="Filter members"
            className="flex max-w-full gap-1 overflow-x-auto rounded-full border border-border bg-surface-hover p-1"
          >
            {(
              [
                ["all", "All members", members.length],
                ["inside", "In gym", counts.inside],
                ["out", "Checked out", counts.out],
                ["absent", "Not present", counts.absent],
                ["overdue", "Overdue", counts.overdue],
              ] as const
            ).map(([key, label, n]) => {
              const on = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setFilter(key);
                    setLimit(PAGE);
                  }}
                  className={cn(
                    "tabular shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                    on ? "bg-text text-primary-ink shadow-sm" : "text-muted hover:bg-surface-raised hover:text-text",
                    !on && key === "overdue" && n > 0 && "text-[#f87171]",
                  )}
                >
                  {label} ({n})
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => startRefresh(() => router.refresh())}
            aria-label="Refresh"
            title="Refresh"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-border bg-surface-hover text-muted transition-colors hover:bg-surface-raised hover:text-text"
          >
            <Icon name="refresh" className={cn("h-4 w-4", refreshing && "animate-spin")} />
          </button>
        </div>
      </div>
      <p className="px-5 pt-3 text-xs text-subtle" aria-live="polite">
        {one
          ? `Press Enter to ${presenceOf(one) === "inside" ? "check out" : "check in"} ${one.name}.`
          : `${rows.length} of ${members.length} members · Tip: type a member ID and press Enter.`}
      </p>

      {rows.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted">
          {query ? `No members match “${query}”.` : "No members in this list."}
        </p>
      ) : (
        <div className="overflow-x-auto px-2 pb-2 pt-1">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-divider text-left text-xs text-subtle">
                <Th label="Member" k="name" sort={sort} onSort={toggleSort} className="pl-5" />
                <Th label="Phone" k="phone" sort={sort} onSort={toggleSort} className="hidden md:table-cell" />
                <Th label="Status" k="presence" sort={sort} onSort={toggleSort} />
                <Th label="Check in" k="checkIn" sort={sort} onSort={toggleSort} className="hidden sm:table-cell" />
                <Th label="Check out" k="checkOut" sort={sort} onSort={toggleSort} className="hidden lg:table-cell" />
                <Th label="Duration" k="duration" sort={sort} onSort={toggleSort} className="hidden lg:table-cell" />
                <th className="px-3 py-2 pr-5 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody ref={bodyRef}>
              {shown.map((m) => {
                const p = presenceOf(m);
                return (
                  <tr
                    key={m.id}
                    className={cn(
                      m.id === highlightId && "row-flash",
                      "group border-b border-divider last:border-b-0 [&>td]:transition-colors hover:[&>td]:bg-surface-hover",
                    )}
                  >
                    <td className="py-3 pl-5 pr-3">
                      <div className="flex items-center gap-3">
                        <MemberAvatar id={m.id} name={m.name} photoUrl={m.photoUrl} />
                        <div className="min-w-0">
                          <Link href={`/members/${m.id}`} className="block truncate font-semibold hover:text-primary">
                            {m.name}
                          </Link>
                          <p className="tabular truncate text-xs text-subtle">
                            {m.id}
                            <span className="md:hidden"> · {formatPhone(m.phone)}</span>
                            {m.status !== "active" && (
                              <span
                                className={cn(
                                  "ml-1.5",
                                  m.status === "expired" ? "text-danger" : m.status === "expiring" ? "text-warning" : "",
                                )}
                              >
                                · {m.status === "expired" ? "Membership expired" : m.status === "expiring" ? "Expiring soon" : "Inactive"}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="tabular hidden px-3 py-2.5 text-muted md:table-cell">{formatPhone(m.phone)}</td>
                    <td className="px-3 py-2.5">
                      <Badge tone={PRESENCE[p].tone} pulse={p === "inside"}>
                        {PRESENCE[p].label}
                      </Badge>
                      {m.visitsToday > 1 && <span className="ml-1.5 text-xs text-muted">×{m.visitsToday}</span>}
                    </td>
                    <td className="tabular hidden px-3 py-2.5 sm:table-cell">{m.checkIn ? formatTime(m.checkIn) : "—"}</td>
                    <td className="tabular hidden px-3 py-2.5 lg:table-cell">{m.checkOut ? formatTime(m.checkOut) : "—"}</td>
                    <td className="tabular hidden px-3 py-2.5 lg:table-cell">
                      {p === "inside" ? <LiveTimer checkIn={m.checkIn} nowMin={nowMin} /> : formatDuration(m.durationMin)}
                    </td>
                    <td className="px-3 py-2 pr-5">
                      <div className="flex justify-end">
                        {p === "inside" ? (
                          <AttendanceButton
                            action={checkOutAction.bind(null, m.visitId!)}
                            returnTo={returnTo}
                            label="Check out"
                            pendingLabel="Saving…"
                            icon="doorOut"
                            variant="softDanger"
                          />
                        ) : m.inactive ? (
                          <span className="py-2 text-xs text-muted">Inactive</span>
                        ) : (
                          <AttendanceButton
                            action={checkInAction.bind(null, m.id)}
                            returnTo={returnTo}
                            label="Check in"
                            pendingLabel="Saving…"
                            icon="doorIn"
                            variant="soft"
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {rows.length > shown.length && (
        <div className="px-3 pb-4 text-center">
          <Button type="button" variant="ghost" size="sm" onClick={() => setLimit((n) => n + PAGE)}>
            Show more ({rows.length - shown.length} left)
          </Button>
        </div>
      )}
    </div>
  );
}

/** Time inside so far, ticking with the gym clock. */
function LiveTimer({ checkIn, nowMin }: { checkIn: string | null; nowMin: number | null }) {
  const start = checkIn ? hhmmToMinutes(checkIn) : null;
  if (start === null || nowMin === null) return <span className="text-muted">In gym</span>;
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold text-success" title="Time in the gym so far">
      <Icon name="clock" className="h-3.5 w-3.5" />
      {formatDuration(Math.max(0, nowMin - start))}
    </span>
  );
}

function Th({
  label,
  k,
  sort,
  onSort,
  className,
}: {
  label: ReactNode;
  k: SortKey;
  sort: { key: SortKey; dir: 1 | -1 };
  onSort: (k: SortKey) => void;
  className?: string;
}) {
  const active = sort.key === k;
  return (
    <th
      className={cn("px-3 py-2 font-medium", className)}
      aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : "none"}
    >
      <button
        type="button"
        onClick={() => onSort(k)}
        className={cn("inline-flex items-center gap-1 hover:text-text", active && "text-text")}
      >
        {label}
        <Icon
          name={active ? (sort.dir === 1 ? "sortUp" : "sortDown") : "sort"}
          className={cn("h-3.5 w-3.5", !active && "opacity-50")}
        />
      </button>
    </th>
  );
}
