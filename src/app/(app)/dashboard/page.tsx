import type { Metadata } from "next";
import { Alert } from "@/components/ui/alert";
import { LinkButton } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { AttendanceNotice } from "@/components/attendance/attendance-notice";
import { TodayMembers } from "@/components/attendance/today-members";
import { ReminderList } from "@/components/fees/reminder-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { requireAdmin } from "@/lib/auth/session";
import { getDashboardSummary } from "@/lib/data/dashboard";
import { listMembers } from "@/lib/data/members";
import { GYM_TIMEZONE, formatDuration, formatLongDate, greeting } from "@/lib/time";
import { LiveClock } from "@/components/live/live-clock";
import { LiveRefresh } from "@/components/live/live-refresh";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage(props: PageProps<"/dashboard">) {
  await requireAdmin();
  const sp = await props.searchParams;
  const summary = await getDashboardSummary();
  const s = summary.connected ? summary : null;
  // Names for the check-out notice; listMembers() is cached per request, so this is free.
  const members = s && typeof sp.notice === "string" ? await listMembers().catch(() => []) : [];

  return (
    <div className="stagger space-y-6">
      <PageHeader
        title="Dashboard"
        description={
          <>
            {greeting()} · <span className="text-text">{formatLongDate()}</span>{" "}
            <LiveClock timeZone={GYM_TIMEZONE} />
          </>
        }
        actions={
          <>
            <LinkButton href="/attendance" variant="secondary" icon={<Icon name="attendance" className="h-4 w-4" />}>
              Attendance history
            </LinkButton>
            <LinkButton href="/members/new" icon={<Icon name="plus" className="h-4 w-4" />}>
              Add member
            </LinkButton>
          </>
        }
      />

      <AttendanceNotice params={sp} members={members} />

      {!summary.connected && (
        <Alert
          tone={summary.error ? "danger" : "info"}
          title={summary.error ? "Couldn't load data from Google Sheets" : "Google Sheets isn't connected yet"}
          action={
            <LinkButton href="/settings" variant="secondary" size="sm">
              View setup
            </LinkButton>
          }
        >
          {summary.error ?? "Member, attendance and fee figures will appear here once the data source is set up."}
        </Alert>
      )}

      {/* Key numbers */}
      <section aria-label="Key numbers" className="stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Total members" value={s?.totalMembers ?? null} icon="members" tone="primary" />
        <StatCard
          label="Active"
          value={s?.activeMembers ?? null}
          icon="userCheck"
          tone="success"
          hint={s?.expiringMembers ? `${s.expiringMembers} expiring within 7 days` : undefined}
        />
        <StatCard label="Expired" value={s?.expiredMembers ?? null} icon="userX" tone="danger" />
        <StatCard label="In gym now" value={s ? s.insideNow.length : null} icon="doorIn" tone="accent" />
        <StatCard
          label="Check-ins today"
          value={s?.checkInsToday ?? null}
          icon="attendance"
          tone="info"
          hint={s ? `${s.checkOutsToday ?? 0} checked out` : undefined}
        />
        <StatCard label="Fees due today" value={s?.feesDueToday ?? null} icon="wallet" tone="warning" />
      </section>

      {s && (
      <Card>
          <CardHeader
            title="Today's members"
            icon="members"
            action={<LiveRefresh />}
            description={`${s.insideNow.length} in gym now · ${s.visitedToday} visited today · average stay ${formatDuration(s.averageStayMin)}`}
          />
          <TodayMembers
            members={s.todayMembers}
            returnTo="/dashboard"
            resetKey={[sp.notice, sp.m, sp.t].map(String).join("|")}
            timeZone={GYM_TIMEZONE}
            highlightId={typeof sp.m === "string" ? sp.m : undefined}
          />
        </Card>
      )}

      <Card>
        <CardHeader
          title="Fee reminders"
          icon="wallet"
          tone="warning"
          description="Overdue, due today and due this week."
          action={
            <LinkButton href="/fees" variant="ghost" size="sm">
              Open <Icon name="arrowRight" className="h-4 w-4" />
            </LinkButton>
          }
        />
        <CardBody className="p-0">
          {s && s.reminders.length > 0 ? (
            <>
              <ReminderList reminders={s.reminders} compact />
              {s.reminderTotal > s.reminders.length && (
                <p className="border-t border-border px-5 py-3 text-xs text-muted">
                  +{s.reminderTotal - s.reminders.length} more on the Fees page
                </p>
              )}
            </>
          ) : (
            <EmptyState
              icon="wallet"
              title={s ? "All caught up" : "No reminders"}
              description={
                s
                  ? "No fees are overdue or due in the next week."
                  : "Upcoming and overdue fees will appear here once Google Sheets is connected."
              }
            />
          )}
        </CardBody>
      </Card>
    </div>
  );
}
