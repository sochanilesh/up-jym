import type { Metadata } from "next";
import { Alert } from "@/components/ui/alert";
import { LinkButton } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { AttendanceNotice } from "@/components/attendance/attendance-notice";
import { VisitList } from "@/components/attendance/visit-list";
import { ReminderList } from "@/components/fees/reminder-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { requireAdmin } from "@/lib/auth/session";
import { getDashboardSummary } from "@/lib/data/dashboard";
import { listMembers } from "@/lib/data/members";
import { todayIso } from "@/lib/membership";
import { formatLongDate, greeting } from "@/lib/time";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage(props: PageProps<"/dashboard">) {
  await requireAdmin();
  const sp = await props.searchParams;
  const today = todayIso();
  const summary = await getDashboardSummary();
  const s = summary.connected ? summary : null;
  // Names for the check-out notice; listMembers() is cached per request, so this is free.
  const members = s && typeof sp.notice === "string" ? await listMembers().catch(() => []) : [];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        description={
          <>
            {greeting()} · <span className="text-text">{formatLongDate()}</span>
          </>
        }
        actions={
          <>
            <LinkButton href="/attendance" variant="secondary" icon={<Icon name="login" className="h-4 w-4" />}>
              Record attendance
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
      <section aria-label="Key numbers" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Total members" value={s?.totalMembers ?? null} icon="members" tone="lime" />
        <StatCard
          label="Active"
          value={s?.activeMembers ?? null}
          icon="userCheck"
          tone="success"
          hint={s?.expiringMembers ? `${s.expiringMembers} expiring within 7 days` : undefined}
        />
        <StatCard label="Expired" value={s?.expiredMembers ?? null} icon="userX" tone="danger" />
        <StatCard label="Check-ins today" value={s?.checkInsToday ?? null} icon="doorIn" tone="info" />
        <StatCard label="Check-outs today" value={s?.checkOutsToday ?? null} icon="doorOut" tone="accent" />
        <StatCard label="Fees due today" value={s?.feesDueToday ?? null} icon="wallet" tone="warning" />
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Today's attendance"
            description="Members inside now and recent check-outs."
            action={
              <LinkButton href="/attendance" variant="ghost" size="sm">
                Open <Icon name="arrowRight" className="h-4 w-4" />
              </LinkButton>
            }
          />
          <CardBody className="p-0">
            {s && (s.insideNow.length > 0 || s.recentCheckOuts.length > 0) ? (
              <>
                {s.insideNow.length > 0 && (
                  <>
                    <p className="border-b border-border px-5 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
                      Inside now · {s.insideNow.length}
                    </p>
                    <VisitList visits={s.insideNow} today={today} returnTo="/dashboard" compact />
                  </>
                )}
                {s.recentCheckOuts.length > 0 && (
                  <>
                    <p className="border-y border-border px-5 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
                      Recent check-outs
                    </p>
                    <VisitList visits={s.recentCheckOuts} today={today} returnTo="/dashboard" compact />
                  </>
                )}
              </>
            ) : (
              <EmptyState
                icon="attendance"
                title="No check-ins yet today"
                description={
                  s
                    ? "Members you check in on the Attendance page appear here."
                    : "Attendance will appear here once Google Sheets is connected."
                }
                action={
                  s ? (
                    <LinkButton href="/attendance" icon={<Icon name="doorIn" className="h-4 w-4" />}>
                      Check in a member
                    </LinkButton>
                  ) : undefined
                }
              />
            )}
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="Fee reminders"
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
    </div>
  );
}
