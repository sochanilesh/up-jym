import type { Metadata } from "next";
import { Alert } from "@/components/ui/alert";
import { LinkButton } from "@/components/ui/button";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/card";
import { AttendanceNotice } from "@/components/attendance/attendance-notice";
import { TodayMembers } from "@/components/attendance/today-members";
import { ReminderGrid } from "@/components/fees/reminder-grid";
import { BarSparkline, LineSparkline, RingChart } from "@/components/charts/mini-charts";
import { KpiCard, LivePill } from "@/components/dashboard/kpi-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { requireAdmin } from "@/lib/auth/session";
import { getDashboardSummary, type DashboardSummary } from "@/lib/data/dashboard";
import { listMembers } from "@/lib/data/members";
import { GYM_TIMEZONE, formatDuration, formatLongDate, greeting, hourLabel } from "@/lib/time";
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
      <KpiRow s={s} />

      {s && (
        <Card>
          <CardHeader
            title="Today's members"
            icon="members"
            action={<LiveRefresh label="Live status" />}
            description={`${s.insideNow.length} in gym now · ${s.visitedToday} visited today · average stay ${formatDuration(s.averageStayMin)}`}
          />
          <TimelineStrip s={s} />
          <TodayMembers
            members={s.todayMembers}
            overdueIds={s.overdueIds}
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
        <CardBody>
          {s && s.reminders.length > 0 ? (
            <ReminderGrid
              reminders={s.reminders}
              photos={Object.fromEntries(s.todayMembers.map((m) => [m.id, m.photoUrl]))}
            />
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
        {s && s.reminderTotal > s.reminders.length && (
          <CardFooter className="justify-between">
            <span>+{s.reminderTotal - s.reminders.length} more reminders</span>
            <LinkButton href="/fees" variant="ghost" size="sm">
              View all on Fees <Icon name="arrowRight" className="h-4 w-4" />
            </LinkButton>
          </CardFooter>
        )}
      </Card>
    </div>
  );
}

type Summary = Extract<DashboardSummary, { connected: true }>;

const WEEK_LABELS = ["7 weeks ago", "6 weeks ago", "5 weeks ago", "4 weeks ago", "3 weeks ago", "2 weeks ago", "Last week", "Today"];

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** Six headline numbers, each with a small chart or status line from real data. */
function KpiRow({ s }: { s: Summary | null }) {
  const hours = s?.hourly.hours.map(hourLabel) ?? [];
  const g = s?.growth;
  const avg = s?.hourly.avgDailyCheckIns ?? null;

  return (
    <section aria-label="Key numbers" className="stagger grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-6">
      <KpiCard
        label="Total members"
        value={s?.totalMembers ?? null}
        icon="members"
        tone="primary"
        sub={
          g &&
          (g.newThisMonth > 0 ? (
            <>
              <span className="font-semibold text-primary">+{g.growthPct !== null ? `${g.growthPct}%` : g.newThisMonth}</span>{" "}
              {g.growthPct !== null ? "this month" : "new this month"}
            </>
          ) : (
            "No new members this month"
          ))
        }
        chart={
          g && (
            <LineSparkline
              data={g.weekly}
              labels={WEEK_LABELS}
              color="#a3e635"
              rgb="163,230,53"
              unit="members"
              label={`Members over the last 8 weeks: ${g.weekly.join(", ")}`}
            />
          )
        }
      />
      <KpiCard
        label="Active"
        value={s?.activeMembers ?? null}
        icon="userCheck"
        tone="success"
        sub={
          s && (
            <>
              <span className="text-muted">
                {s.activeMembers}/{s.totalMembers}
              </span>{" "}
              active
              {s.expiringMembers > 0 && <span className="block text-warning">{s.expiringMembers} expiring within 7 days</span>}
            </>
          )
        }
        aside={
          s && (
            <RingChart
              value={s.activeMembers}
              total={s.totalMembers}
              color="#a3e635"
              label={`${s.activeMembers} of ${s.totalMembers} members active`}
            />
          )
        }
      />
      <KpiCard
        label="Expired"
        value={s?.expiredMembers ?? null}
        icon="userX"
        tone="danger"
        sub={
          s &&
          (s.expiredMembers > 0 ? (
            <span className="text-[#f87171]">{plural(s.expiredMembers, "plan")} to renew</span>
          ) : (
            "No expired plans"
          ))
        }
      />
      <KpiCard
        label="In gym now"
        value={s ? s.insideNow.length : null}
        icon="doorIn"
        tone="accent"
        badge={s && <LivePill tone="accent" />}
        sub={s && <>Peak: {s.hourly.peakHour !== null ? hourLabel(s.hourly.peakHour) : "—"}</>}
        chart={
          s && (
            <LineSparkline
              data={s.hourly.insideToday}
              labels={hours}
              color="#8b5cf6"
              rgb="139,92,246"
              unit="inside"
              label="Members inside the gym, hour by hour today"
            />
          )
        }
      />
      <KpiCard
        label="Check-ins today"
        value={s?.checkInsToday ?? null}
        icon="attendance"
        tone="info"
        sub={
          s && (
            <>
              {s.checkInsToday ?? 0} / avg {avg !== null ? Math.round(avg) : "—"} a day · {s.checkOutsToday ?? 0} out
            </>
          )
        }
        chart={
          s && (
            <BarSparkline
              data={s.hourly.checkInsToday}
              labels={hours}
              color="#0ea5e9"
              unit="check-ins"
              label="Check-ins per hour today"
            />
          )
        }
      />
      <KpiCard
        label="Fees due today"
        value={s?.feesDueToday ?? null}
        icon="wallet"
        tone="warning"
        sub={
          s &&
          (s.feesDueToday ? (
            <span className="text-warning">{plural(s.feesDueToday, "fee")} to collect today</span>
          ) : (
            "All clear today"
          ))
        }
      />
    </section>
  );
}

/** Today's summary on the left, busiest hours of the day on the right. */
function TimelineStrip({ s }: { s: Summary }) {
  const h = s.hourly;
  const series = h.typical ?? h.checkInsToday;
  const hasData = series.some((v) => v > 0);
  // The three busiest hours are highlighted in lime.
  const top = series
    .map((v, i) => [v, i] as const)
    .filter(([v]) => v > 0)
    .sort((a, b) => b[0] - a[0])
    .slice(0, 3)
    .map(([, i]) => i);

  const stats: [string, string][] = [
    ["In gym now", String(s.insideNow.length)],
    ["Visited today", String(s.visitedToday)],
    ["Average stay", formatDuration(s.averageStayMin)],
    ["Peak hour", h.peakHour !== null ? hourLabel(h.peakHour) : "—"],
  ];

  return (
    <div className="mx-5 mt-5 flex flex-col gap-4 rounded-card border border-white/[0.07] bg-white/[0.03] p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.05)] lg:flex-row lg:items-center lg:justify-between">
      <dl className="grid flex-1 grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4 lg:max-w-2xl">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-subtle">{label}</dt>
            <dd className="tabular mt-0.5 text-lg font-bold leading-tight text-text">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="min-w-0 lg:w-[340px] lg:shrink-0">
        <div className="mb-2 flex items-center justify-between gap-2 text-xs">
          <span className="truncate font-medium text-muted" title={h.typical ? "Average check-ins per hour over the last 4 weeks" : undefined}>
            {h.typical ? "Peak hours · last 4 weeks" : "Check-ins by hour · today"}
          </span>
          <span className="inline-flex items-center gap-1.5 text-subtle">
            <span className="h-2 w-2 rounded-sm bg-primary" aria-hidden /> Busiest
          </span>
        </div>
        {hasData ? (
          <>
            <BarSparkline
              data={series}
              labels={h.hours.map(hourLabel)}
              color="#a3e635"
              unit={h.typical ? "check-ins on average" : "check-ins"}
              digits={h.typical ? 1 : 0}
              highlight={top}
              className="h-12"
              label={`Busiest hours: ${top.map((i) => hourLabel(h.hours[i])).join(", ")}`}
            />
            <div className="tabular mt-1 flex justify-between text-[10px] text-subtle" aria-hidden>
              <span>{hourLabel(h.hours[0])}</span>
              <span>{hourLabel(h.hours[Math.floor(h.hours.length / 2)])}</span>
              <span>{hourLabel(h.hours[h.hours.length - 1])}</span>
            </div>
          </>
        ) : (
          <p className="grid h-12 place-items-center rounded-control border border-dashed border-border text-xs text-subtle">
            Peak hours appear once members start checking in.
          </p>
        )}
      </div>
    </div>
  );
}
