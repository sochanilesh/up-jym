import type { Metadata } from "next";
import Link from "next/link";
import { AttendanceButton } from "@/components/attendance/attendance-button";
import { AttendanceNotice } from "@/components/attendance/attendance-notice";
import { LiveRefresh } from "@/components/live/live-refresh";
import { VisitList } from "@/components/attendance/visit-list";
import { MemberStatusBadge } from "@/components/members/status-badge";
import { MemberAvatar } from "@/components/members/member-avatar";
import { SheetsUnavailable } from "@/components/members/sheets-unavailable";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { requireAdmin } from "@/lib/auth/session";
import { listVisits, openVisit, summarizeDay, type Visit } from "@/lib/data/attendance";
import { listMembers, type Member } from "@/lib/data/members";
import { SheetsError, isSheetsConfigured } from "@/lib/google/sheets";
import { formatDate, formatPhone, isIsoDate, memberMatches, todayIso } from "@/lib/membership";
import { formatDuration, formatTime } from "@/lib/time";
import { checkInAction, checkOutAction } from "./actions";

export const metadata: Metadata = { title: "Attendance" };

const MAX_RESULTS = 8;

export default async function AttendancePage(props: PageProps<"/attendance">) {
  await requireAdmin();
  const sp = await props.searchParams;
  const today = todayIso();
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 60);
  const dateParam = typeof sp.date === "string" ? sp.date : "";
  const date = isIsoDate(dateParam) && dateParam <= today ? dateParam : today;
  const isToday = date === today;

  // Where buttons send you back to (keeps the search and date; drops old notices).
  const keep = new URLSearchParams();
  if (q) keep.set("q", q);
  if (!isToday) keep.set("date", date);
  const returnTo = keep.toString() ? `/attendance?${keep.toString()}` : "/attendance";

  const header = (
    <PageHeader
      title="Attendance"
      description={isToday ? `Check members in and out · Today, ${formatDate(today)}` : `History for ${formatDate(date)}`}
      actions={isToday ? <LiveRefresh label="Live status" /> : undefined}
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
  let visits: Visit[];
  try {
    [members, visits] = await Promise.all([listMembers(), listVisits()]);
  } catch (err) {
    return (
      <div className="space-y-6">
        {header}
        <SheetsUnavailable error={err instanceof SheetsError ? err.message : "Unexpected error."} />
      </div>
    );
  }

  const day = summarizeDay(visits, date);
  const dayVisits = visits.filter((v) => v.date === date).sort((a, b) => b.checkIn.localeCompare(a.checkIn));
  const finished = dayVisits.filter((v) => v.durationMin !== null);
  const avg = finished.length ? Math.round(finished.reduce((s, v) => s + (v.durationMin ?? 0), 0) / finished.length) : null;

  const results = q ? members.filter((m) => memberMatches(m, q)).slice(0, MAX_RESULTS) : [];
  const totalMatches = q ? members.filter((m) => memberMatches(m, q)).length : 0;

  return (
    <div className="space-y-6">
      {header}

      <AttendanceNotice params={sp} members={members} />

      <section aria-label="Attendance summary" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Inside now" value={isToday ? day.inside.length : null} icon="userCheck" tone="primary" />
        <StatCard label={isToday ? "Check-ins today" : "Check-ins"} value={day.checkIns} icon="doorIn" tone="info" />
        <StatCard label={isToday ? "Check-outs today" : "Check-outs"} value={day.checkOuts} icon="doorOut" tone="accent" />
        <StatCard label="Average visit" value={avg === null ? null : formatDuration(avg)} icon="clock" tone="success" />
      </section>

      {isToday && (
        <Card>
          <CardHeader title="Check in" icon="doorIn" tone="primary" description="Search by name, phone number or member ID." />
          <div className="p-4 sm:p-5">
            <form role="search" action="/attendance" className="flex gap-2">
              <label htmlFor="q" className="sr-only">
                Find a member
              </label>
              <div className="relative flex-1">
                <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
                <Input id="q" name="q" defaultValue={q} placeholder="e.g. Rahul, 98765 or BFG-0001" className="pl-10" autoFocus={!q} />
              </div>
              <Button type="submit" variant="secondary" className="h-11">
                Search
              </Button>
            </form>
          </div>

          {q &&
            (results.length === 0 ? (
              <EmptyState icon="search" title="No members match" description="Try a different name, phone number or member ID." />
            ) : (
              <ul className="divide-y divide-divider border-t border-divider">
                {results.map((m) => {
                  const inside = openVisit(visits, m.id, today);
                  return (
                    <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 transition-colors hover:bg-surface-hover">
                      <MemberAvatar id={m.id} name={m.name} photoUrl={m.photoFileId ? `/api/members/${m.id}/files/${m.photoFileId}` : null} />
                      <div className="min-w-0 flex-1">
                        <Link href={`/members/${m.id}`} className="block truncate font-semibold hover:text-primary">
                          {m.name}
                        </Link>
                        <p className="tabular text-xs text-subtle">
                          {m.id} · {formatPhone(m.phone)}
                          {inside && ` · inside since ${formatTime(inside.checkIn)}`}
                        </p>
                      </div>
                      <MemberStatusBadge status={m.status} />
                      {inside ? (
                        <AttendanceButton
                          action={checkOutAction.bind(null, inside.id)}
                          returnTo={returnTo}
                          label="Check out"
                          pendingLabel="Saving…"
                          icon="doorOut"
                          variant="softDanger"
                        />
                      ) : m.manualStatus === "inactive" ? (
                        <span className="text-xs text-muted">Inactive</span>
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
                    </li>
                  );
                })}
                {totalMatches > results.length && (
                  <li className="px-5 py-3 text-center text-xs text-muted">
                    {totalMatches - results.length} more match. Type more of the name or the phone number.
                  </li>
                )}
              </ul>
            ))}
        </Card>
      )}

      {isToday && (
        <Card>
          <CardHeader title="Inside now" icon="userCheck" tone="accent" description="Members checked in and not yet checked out." />
          {day.inside.length === 0 ? (
            <EmptyState icon="userCheck" title="Nobody is inside" description="Search for a member above to check them in." />
          ) : (
            <VisitList visits={day.inside} today={today} returnTo={returnTo} />
          )}
        </Card>
      )}

      <Card>
        <CardHeader title={isToday ? "Today's visits" : "Visits"} icon="attendance" tone="info" description="Newest check-in first." />
        <form action="/attendance" className="flex flex-wrap items-end gap-2 border-b border-divider p-4 sm:p-5">
          <div className="space-y-1.5">
            <label htmlFor="date" className="block text-sm font-medium">
              Day
            </label>
            <Input id="date" name="date" type="date" defaultValue={date} max={today} className="w-44" />
          </div>
          <Button type="submit" variant="secondary" className="h-11">
            Show
          </Button>
          {!isToday && (
            <Link href="/attendance" className="h-11 px-2 text-sm font-medium leading-[44px] text-muted hover:text-text">
              Back to today
            </Link>
          )}
        </form>
        {dayVisits.length === 0 ? (
          <EmptyState
            icon="attendance"
            title="No visits"
            description={isToday ? "Check-ins recorded today will appear here." : `No one checked in on ${formatDate(date)}.`}
          />
        ) : (
          <VisitList visits={dayVisits} today={today} returnTo={returnTo} allowRemove />
        )}
      </Card>
    </div>
  );
}
