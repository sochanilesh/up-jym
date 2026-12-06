import "server-only";
import { SheetsError, isSheetsConfigured } from "@/lib/google/sheets";
import { todayIso } from "@/lib/membership";
import { listMembers } from "./members";
import { listVisits, summarizeDay, type Visit } from "./attendance";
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
    };

export async function getDashboardSummary(): Promise<DashboardSummary> {
  if (!isSheetsConfigured()) return { connected: false };
  try {
    const today = todayIso();
    const [members, payments, visits] = await Promise.all([listMembers(), listPayments(), listVisits()]);
    const reminders = buildReminders(members, payments, today);
    const day = summarizeDay(visits, today);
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
    };
  } catch (err) {
    return { connected: false, error: err instanceof SheetsError ? err.message : "Couldn't load data from Google Sheets." };
  }
}
