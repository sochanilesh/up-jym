import "server-only";
import { SheetsError, isSheetsConfigured } from "@/lib/google/sheets";
import { todayIso } from "@/lib/membership";
import { listMembers } from "./members";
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
    };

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
    };
  } catch (err) {
    return { connected: false, error: err instanceof SheetsError ? err.message : "Couldn't load data from Google Sheets." };
  }
}
