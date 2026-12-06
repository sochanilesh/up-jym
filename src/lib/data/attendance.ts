import "server-only";
import { cache } from "react";
import { appendRow, batchUpdate, getRows, updateRange, withWriteLock } from "@/lib/google/sheets";
import { daysBetween, isIsoDate, todayIso } from "@/lib/membership";
import { minutesBetween, nowTime } from "@/lib/time";
import type { Member } from "./members";
import { TABS, ensureSchema, tabRange } from "./schema";

const WIDTH = TABS.Attendance.length;
const ID_PREFIX = "ATT-";

/**
 * One gym visit. Dates are "YYYY-MM-DD" and times "HH:MM" (24-hour), both in
 * the gym's time zone. `checkOut` is "" while the member is still inside.
 */
export type Visit = {
  id: string;
  memberId: string;
  memberName: string;
  date: string;
  checkIn: string;
  checkOut: string;
  durationMin: number | null;
};

function fromRow(r: string[]): Visit {
  const d = r[6].trim();
  const n = d === "" ? NaN : Number(d);
  return {
    id: r[0].trim(),
    memberId: r[1].trim(),
    memberName: r[2],
    date: r[3].trim(),
    checkIn: r[4].trim(),
    checkOut: r[5].trim(),
    durationMin: Number.isFinite(n) ? n : null,
  };
}

function toRow(v: Visit): string[] {
  return [v.id, v.memberId, v.memberName, v.date, v.checkIn, v.checkOut, v.durationMin === null ? "" : String(v.durationMin)];
}

async function readAll(): Promise<{ visit: Visit; row: number }[]> {
  await ensureSchema();
  const rows = await getRows(tabRange("Attendance", 2), WIDTH);
  return rows
    .map((r, i) => ({ r, row: i + 2 }))
    .filter(({ r }) => r[0].trim() !== "")
    .map(({ r, row }) => ({ visit: fromRow(r), row }));
}

/** All visits, newest first. Cached for the duration of one request. */
export const listVisits = cache(async (): Promise<Visit[]> => {
  return (await readAll()).map((x) => x.visit).reverse();
});

/** Visits on one day, newest check-in first. */
export async function listVisitsOn(date: string): Promise<Visit[]> {
  return (await listVisits()).filter((v) => v.date === date).sort((a, b) => b.checkIn.localeCompare(a.checkIn));
}

/** Today's open visit for a member, if they're inside right now. */
export function openVisit(visits: Visit[], memberId: string, today = todayIso()): Visit | undefined {
  return visits.find((v) => v.memberId === memberId && v.date === today && !v.checkOut);
}

function nextId(existing: string[]): string {
  const max = existing.reduce((acc, id) => {
    const n = id.startsWith(ID_PREFIX) ? Number(id.slice(ID_PREFIX.length)) : NaN;
    return Number.isFinite(n) && n > acc ? n : acc;
  }, 0);
  return `${ID_PREFIX}${String(max + 1).padStart(5, "0")}`;
}

export type CheckInResult = { ok: true; visit: Visit } | { ok: false; reason: "inside"; since: string };

export async function checkIn(member: Pick<Member, "id" | "name">): Promise<CheckInResult> {
  return withWriteLock(async () => {
    const all = (await readAll()).map((x) => x.visit); // fresh read inside the lock
    const today = todayIso();
    const open = all.find((v) => v.memberId === member.id && v.date === today && !v.checkOut);
    if (open) return { ok: false, reason: "inside", since: open.checkIn };
    const visit: Visit = {
      id: nextId(all.map((v) => v.id)),
      memberId: member.id,
      memberName: member.name,
      date: today,
      checkIn: nowTime(),
      checkOut: "",
      durationMin: null,
    };
    await appendRow("Attendance", toRow(visit));
    return { ok: true, visit };
  });
}

export type CheckOutResult =
  | { ok: true; visit: Visit }
  | { ok: false; reason: "not_found" | "already_out"; visit?: Visit };

export async function checkOut(visitId: string): Promise<CheckOutResult> {
  return withWriteLock(async () => {
    const found = (await readAll()).find((x) => x.visit.id === visitId);
    if (!found) return { ok: false, reason: "not_found" };
    if (found.visit.checkOut) return { ok: false, reason: "already_out", visit: found.visit };
    const today = todayIso();
    const out = nowTime();
    const gap = isIsoDate(found.visit.date) ? daysBetween(found.visit.date, today) : 0;
    const minutes = minutesBetween(found.visit.checkIn, out, Math.max(0, gap));
    const visit: Visit = { ...found.visit, checkOut: out, durationMin: minutes !== null && minutes >= 0 ? minutes : null };
    await updateRange(`Attendance!F${found.row}:G${found.row}`, [[visit.checkOut, visit.durationMin === null ? "" : String(visit.durationMin)]]);
    return { ok: true, visit };
  });
}

/** Removes a visit recorded by mistake. */
export async function deleteVisit(visitId: string): Promise<Visit | null> {
  return withWriteLock(async () => {
    const tabs = await ensureSchema();
    const found = (await readAll()).find((x) => x.visit.id === visitId);
    if (!found) return null;
    await batchUpdate([
      {
        deleteDimension: {
          range: { sheetId: tabs.get("Attendance"), dimension: "ROWS", startIndex: found.row - 1, endIndex: found.row },
        },
      },
    ]);
    return found.visit;
  });
}

export type AttendanceSummary = {
  checkIns: number;
  checkOuts: number;
  inside: Visit[];
  recentOut: Visit[];
};

export function summarizeDay(visits: Visit[], date: string): AttendanceSummary {
  const day = visits.filter((v) => v.date === date);
  return {
    checkIns: day.length,
    checkOuts: day.filter((v) => v.checkOut).length,
    inside: day.filter((v) => !v.checkOut).sort((a, b) => a.checkIn.localeCompare(b.checkIn)),
    recentOut: day.filter((v) => v.checkOut).sort((a, b) => b.checkOut.localeCompare(a.checkOut)),
  };
}
