import "server-only";
import { SheetsError, isSheetsConfigured } from "@/lib/google/sheets";
import { addDays, daysBetween, isIsoDate, todayIso } from "@/lib/membership";
import { nowTime } from "@/lib/time";
import { listMembers, type Member } from "./members";
import { listVisits, summarizeDay, type Visit } from "./attendance";
import type { TodayMember } from "@/components/attendance/today-members";
import { buildReminders, listPayments, type FeeReminder } from "./payments";

export { isSheetsConfigured };

/**
 * Dashboard figures. A figure is `null` when its module isn't built yet or the
 * data source is unavailable — the UI shows "—", never a made-up number.
 */
export type DashboardSummary =
  | { connected: false; error?: string }
  | {
      connected: true;
      totalMembers: number;
      activeMembers: number;
      expiringMembers: number;
      expiredMembers: number;
      checkInsToday: number | null;
      checkOutsToday: number | null;
      /** Today's open visits (oldest check-in first) and latest check-outs. */
      insideNow: Visit[];
      recentCheckOuts: Visit[];
      feesDueToday: number | null;
      /** Most urgent fee reminders (overdue, due today, due within the week). */
      reminders: FeeReminder[];
      reminderTotal: number;
      /** Every member with today's latest visit, for the dashboard table. */
      todayMembers: TodayMember[];
      /** Distinct members who came in today, and average finished visit (minutes). */
      visitedToday: number;
      averageStayMin: number | null;
      /** Member IDs with an overdue fee (balance or renewal). */
      overdueIds: string[];
      growth: MemberGrowth;
      hourly: HourlyActivity;
    };

/** Member count at the end of each of the last 8 weeks, plus this month's joins. */
export type MemberGrowth = {
  weekly: number[];
  /** Members who joined in the last 30 days. */
  newThisMonth: number;
  /** newThisMonth as a % of the count 30 days ago; null when that count was 0. */
  growthPct: number | null;
};

/** Gym-hour buckets (hour of day, 24h) with today's and typical activity. */
export type HourlyActivity = {
  hours: number[];
  checkInsToday: number[];
  /** Members inside during each hour today; null for hours still to come. */
  insideToday: (number | null)[];
  /** Average check-ins per hour over the past 28 days (not today); null without history. */
  typical: number[] | null;
  /** Busiest hour of day (from history, else today); null when there are no visits. */
  peakHour: number | null;
  /** Average check-ins per day over the past 28 days; null without history. */
  avgDailyCheckIns: number | null;
};

const HISTORY_DAYS = 28;

function hourOf(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  return m ? Number(m[1]) : null;
}

function minutesOf(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

function joinDate(m: Member): string | null {
  if (isIsoDate(m.joiningDate)) return m.joiningDate;
  const created = m.createdAt.slice(0, 10);
  return isIsoDate(created) ? created : null;
}

function memberGrowth(members: Member[], today: string): MemberGrowth {
  // Members with no usable date count as having always been here.
  const dates = members.map(joinDate);
  const countBy = (iso: string) => dates.filter((d) => d === null || d <= iso).length;
  const weekly = Array.from({ length: 8 }, (_, i) => countBy(addDays(today, -7 * (7 - i))));
  const monthAgo = addDays(today, -30);
  const base = countBy(monthAgo);
  const newThisMonth = members.length - base;
  return { weekly, newThisMonth, growthPct: base > 0 ? Math.round((newThisMonth / base) * 100) : null };
}

function hourlyActivity(visits: Visit[], today: string): HourlyActivity {
  const since = addDays(today, -HISTORY_DAYS);
  const todays = visits.filter((v) => v.date === today);
  const past = visits.filter((v) => v.date >= since && v.date < today);

  // 5 am – 10 pm, widened to fit any visit outside those hours.
  let first = 5;
  let last = 22;
  for (const v of [...todays, ...past]) {
    const h = hourOf(v.checkIn);
    if (h === null) continue;
    first = Math.min(first, h);
    last = Math.max(last, h);
  }
  const hours = Array.from({ length: last - first + 1 }, (_, i) => first + i);

  const perHour = (list: Visit[]) => {
    const counts = hours.map(() => 0);
    for (const v of list) {
      const h = hourOf(v.checkIn);
      if (h !== null) counts[h - first]++;
    }
    return counts;
  };
  const checkInsToday = perHour(todays);

  const nowMin = minutesOf(nowTime()) ?? 0;
  const insideToday = hours.map((h) => {
    if (h * 60 > nowMin) return null;
    const start = h * 60;
    const end = Math.min((h + 1) * 60, nowMin + 1);
    return todays.filter((v) => {
      const a = minutesOf(v.checkIn);
      const b = v.checkOut ? minutesOf(v.checkOut) : null;
      return a !== null && a < end && (b === null || b > start);
    }).length;
  });

  // Average over the days since attendance tracking started (at most 28).
  const earliest = past.reduce<string | null>((min, v) => (min === null || v.date < min ? v.date : min), null);
  const days = earliest ? daysBetween(earliest, today) : 0;
  const typical = days > 0 ? perHour(past).map((n) => n / days) : null;
  const avgDailyCheckIns = days > 0 ? past.length / days : null;

  const basis = typical ?? checkInsToday;
  const max = Math.max(0, ...basis);
  const peakHour = max > 0 ? hours[basis.indexOf(max)] : null;

  return { hours, checkInsToday, insideToday, typical, peakHour, avgDailyCheckIns };
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  if (!isSheetsConfigured()) return { connected: false };
  try {
    const today = todayIso();
    const [members, payments, visits] = await Promise.all([listMembers(), listPayments(), listVisits()]);
    const reminders = buildReminders(members, payments, today);
    const day = summarizeDay(visits, today);
    // Today's visits per member, newest check-in first.
    const todays = visits.filter((v) => v.date === today).sort((a, b) => b.checkIn.localeCompare(a.checkIn));
    const byMember = new Map<string, Visit[]>();
    for (const v of todays) byMember.set(v.memberId, [...(byMember.get(v.memberId) ?? []), v]);
    const finished = todays.filter((v) => v.durationMin !== null);
    const count = (s: string) => members.filter((m) => m.status === s).length;
    const overdueIds = [...new Set(reminders.filter((r) => r.daysUntil < 0).map((r) => r.memberId))];
    return {
      connected: true,
      totalMembers: members.length,
      activeMembers: count("active") + count("expiring"),
      expiringMembers: count("expiring"),
      expiredMembers: count("expired"),
      checkInsToday: day.checkIns,
      checkOutsToday: day.checkOuts,
      insideNow: day.inside,
      recentCheckOuts: day.recentOut.slice(0, 5),
      feesDueToday: reminders.filter((r) => r.daysUntil === 0).length,
      reminders: reminders.slice(0, 6),
      reminderTotal: reminders.length,
      todayMembers: members.map((m) => {
        const mine = byMember.get(m.id) ?? [];
        // Latest visit: the open one if inside, otherwise the most recent check-in.
        const v = mine.find((x) => !x.checkOut) ?? mine[0];
        return {
          id: m.id,
          name: m.name,
          phone: m.phone,
          status: m.status,
          inactive: m.manualStatus === "inactive",
          photoUrl: m.photoFileId ? `/api/members/${m.id}/files/${m.photoFileId}` : null,
          visitId: v?.id ?? null,
          checkIn: v?.checkIn ?? null,
          checkOut: v?.checkOut || null,
          durationMin: v?.durationMin ?? null,
          visitsToday: mine.length,
        };
      }),
      visitedToday: byMember.size,
      averageStayMin: finished.length
        ? Math.round(finished.reduce((sum, x) => sum + (x.durationMin ?? 0), 0) / finished.length)
        : null,
      overdueIds,
      growth: memberGrowth(members, today),
      hourly: hourlyActivity(visits, today),
    };
  } catch (err) {
    return { connected: false, error: err instanceof SheetsError ? err.message : "Couldn't load data from Google Sheets." };
  }
}
