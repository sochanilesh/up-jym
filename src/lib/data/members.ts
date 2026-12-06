import "server-only";
import { cache } from "react";
import { appendRow, batchUpdate, getRows, updateRange, withWriteLock, columnLetter } from "@/lib/google/sheets";
import { memberStatus, todayIso, type MemberStatus } from "@/lib/membership";
import { TABS, ensureSchema, tabRange } from "./schema";

const WIDTH = TABS.Members.length;
const ID_PREFIX = "BFG-";

export type Member = {
  id: string;
  name: string;
  phone: string;
  address: string;
  emergencyName: string;
  emergencyPhone: string;
  joiningDate: string;
  plan: string;
  startDate: string;
  expiryDate: string;
  /** Manual flag: "active" or "inactive". */
  manualStatus: "active" | "inactive";
  photoFileId: string;
  documentFileIds: string[];
  notes: string;
  createdAt: string;
  updatedAt: string;
  /** Derived from manualStatus + expiry date. */
  status: MemberStatus;
};

export type MemberInput = Pick<
  Member,
  | "name"
  | "phone"
  | "address"
  | "emergencyName"
  | "emergencyPhone"
  | "joiningDate"
  | "plan"
  | "startDate"
  | "expiryDate"
  | "manualStatus"
  | "notes"
>;

function fromRow(r: string[], today: string): Member {
  const manualStatus = r[10].trim().toLowerCase() === "inactive" ? "inactive" : "active";
  return {
    id: r[0].trim(),
    name: r[1],
    phone: r[2],
    address: r[3],
    emergencyName: r[4],
    emergencyPhone: r[5],
    joiningDate: r[6],
    plan: r[7],
    startDate: r[8],
    expiryDate: r[9],
    manualStatus,
    photoFileId: r[11],
    documentFileIds: r[12] ? r[12].split(",").map((s) => s.trim()).filter(Boolean) : [],
    notes: r[13],
    createdAt: r[14],
    updatedAt: r[15],
    status: memberStatus(manualStatus, r[9], today),
  };
}

function toRow(m: Omit<Member, "status">): string[] {
  return [
    m.id,
    m.name,
    m.phone,
    m.address,
    m.emergencyName,
    m.emergencyPhone,
    m.joiningDate,
    m.plan,
    m.startDate,
    m.expiryDate,
    m.manualStatus,
    m.photoFileId,
    m.documentFileIds.join(","),
    m.notes,
    m.createdAt,
    m.updatedAt,
  ];
}

async function readAll(): Promise<{ member: Member; row: number }[]> {
  await ensureSchema();
  const rows = await getRows(tabRange("Members", 2), WIDTH);
  const today = todayIso();
  return rows
    .map((r, i) => ({ r, row: i + 2 }))
    .filter(({ r }) => r[0].trim() !== "")
    .map(({ r, row }) => ({ member: fromRow(r, today), row }));
}

/** All members, newest first. Cached for the duration of one request. */
export const listMembers = cache(async (): Promise<Member[]> => {
  const all = await readAll();
  return all.map((x) => x.member).reverse();
});

export const getMember = cache(async (id: string): Promise<Member | null> => {
  const all = await listMembers();
  return all.find((m) => m.id === id) ?? null;
});

function nextId(existing: string[]): string {
  const max = existing.reduce((acc, id) => {
    const n = id.startsWith(ID_PREFIX) ? Number(id.slice(ID_PREFIX.length)) : NaN;
    return Number.isFinite(n) && n > acc ? n : acc;
  }, 0);
  return `${ID_PREFIX}${String(max + 1).padStart(4, "0")}`;
}

const nowStamp = () => new Date().toISOString();

export async function createMember(input: MemberInput): Promise<Member> {
  return withWriteLock(async () => {
    const all = await readAll(); // fresh read inside the lock so IDs never collide
    const now = nowStamp();
    const record = {
      ...input,
      id: nextId(all.map((x) => x.member.id)),
      photoFileId: "",
      documentFileIds: [],
      createdAt: now,
      updatedAt: now,
    };
    await appendRow("Members", toRow(record));
    return { ...record, status: memberStatus(record.manualStatus, record.expiryDate) };
  });
}

export async function updateMember(id: string, input: MemberInput): Promise<Member | null> {
  return withWriteLock(async () => {
    const found = (await readAll()).find((x) => x.member.id === id);
    if (!found) return null;
    const record: Omit<Member, "status"> = { ...found.member, ...input, id, updatedAt: nowStamp() };
    await updateRange(`Members!A${found.row}:${columnLetter(WIDTH)}${found.row}`, [toRow(record)]);
    return { ...record, status: memberStatus(record.manualStatus, record.expiryDate) };
  });
}

export async function deleteMember(id: string): Promise<boolean> {
  return withWriteLock(async () => {
    const tabs = await ensureSchema();
    const found = (await readAll()).find((x) => x.member.id === id);
    if (!found) return false;
    await batchUpdate([
      {
        deleteDimension: {
          range: { sheetId: tabs.get("Members"), dimension: "ROWS", startIndex: found.row - 1, endIndex: found.row },
        },
      },
    ]);
    return true;
  });
}

/** Uncached read, for use right before a write. */
export async function getMemberFresh(id: string): Promise<Member | null> {
  return (await readAll()).find((x) => x.member.id === id)?.member ?? null;
}

/** Updates only the photo / document columns, inside the write lock. */
export async function setMemberFiles(
  id: string,
  next: (m: Member) => { photoFileId: string; documentFileIds: string[] },
): Promise<void> {
  await withWriteLock(async () => {
    const found = (await readAll()).find((x) => x.member.id === id);
    if (!found) throw new Error(`Member ${id} not found`);
    const files = next(found.member);
    await updateRange(`Members!L${found.row}:M${found.row}`, [[files.photoFileId, files.documentFileIds.join(",")]]);
    await updateRange(`Members!P${found.row}`, [[nowStamp()]]);
  });
}

/** Moves a member onto a new paid period (plan, start, expiry columns only). */
export async function setMembershipPeriod(
  id: string,
  period: { plan: string; startDate: string; expiryDate: string },
): Promise<boolean> {
  return withWriteLock(async () => {
    const found = (await readAll()).find((x) => x.member.id === id);
    if (!found) return false;
    await updateRange(`Members!H${found.row}:J${found.row}`, [[period.plan, period.startDate, period.expiryDate]]);
    await updateRange(`Members!P${found.row}`, [[nowStamp()]]);
    return true;
  });
}

/** Members whose phone matches, excluding `exceptId` — used to warn about duplicates. */
export async function findByPhone(phone: string, exceptId?: string): Promise<Member[]> {
  const all = await listMembers();
  return all.filter((m) => m.phone === phone && m.id !== exceptId);
}
