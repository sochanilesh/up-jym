import "server-only";
import { cache } from "react";
import { appendRow, batchUpdate, columnLetter, getRows, updateRange, withWriteLock } from "@/lib/google/sheets";
import { FEE_STATUS_LABEL, REMINDER_WINDOW_DAYS, feeStatus, formatInr, type FeeStatus } from "@/lib/fees";
import { addDays, daysBetween, formatDate, isIsoDate, todayIso } from "@/lib/membership";
import type { Member } from "./members";
import { TABS, ensureSchema, tabRange } from "./schema";

const WIDTH = TABS.Payments.length;
const ID_PREFIX = "PAY-";

/**
 * One fee for one membership period. `amountPaid` is the running total paid
 * towards it, so a partly paid fee is a single row that fills up over time.
 */
export type Payment = {
  id: string;
  memberId: string;
  memberName: string;
  amountDue: number;
  amountPaid: number;
  /** Date of the most recent money received ("" if nothing paid yet). */
  paymentDate: string;
  method: string;
  /** Day after the period ends — when the next fee falls due. */
  nextDueDate: string;
  notes: string;
  createdAt: string;
  plan: string;
  periodStart: string;
  periodEnd: string;
  /** When any unpaid balance has to be cleared by. */
  balanceDueBy: string;
  updatedAt: string;
  /** Derived. */
  status: FeeStatus;
  balance: number;
};

export type PaymentInput = {
  memberId: string;
  memberName: string;
  plan: string;
  periodStart: string;
  periodEnd: string;
  amountDue: number;
  amountPaid: number;
  paymentDate: string;
  method: string;
  balanceDueBy: string;
  notes: string;
};

const amount = (s: string) => {
  const n = Number(s.replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? Math.round(n) : 0;
};

function fromRow(r: string[]): Payment {
  const amountDue = amount(r[3]);
  const amountPaid = amount(r[4]);
  return {
    id: r[0].trim(),
    memberId: r[1].trim(),
    memberName: r[2],
    amountDue,
    amountPaid,
    paymentDate: r[5],
    method: r[6],
    nextDueDate: r[8],
    notes: r[9],
    createdAt: r[10],
    plan: r[11],
    periodStart: r[12],
    periodEnd: r[13],
    balanceDueBy: r[14],
    updatedAt: r[15],
    status: feeStatus(amountDue, amountPaid),
    balance: Math.max(0, amountDue - amountPaid),
  };
}

function toRow(p: Omit<Payment, "status" | "balance">): string[] {
  return [
    p.id,
    p.memberId,
    p.memberName,
    String(p.amountDue),
    String(p.amountPaid),
    p.paymentDate,
    p.method,
    FEE_STATUS_LABEL[feeStatus(p.amountDue, p.amountPaid)], // written for people reading the sheet; the app re-derives it
    p.nextDueDate,
    p.notes,
    p.createdAt,
    p.plan,
    p.periodStart,
    p.periodEnd,
    p.balanceDueBy,
    p.updatedAt,
  ];
}

async function readAll(): Promise<{ payment: Payment; row: number }[]> {
  await ensureSchema();
  const rows = await getRows(tabRange("Payments", 2), WIDTH);
  return rows
    .map((r, i) => ({ r, row: i + 2 }))
    .filter(({ r }) => r[0].trim() !== "")
    .map(({ r, row }) => ({ payment: fromRow(r), row }));
}

/** All fee records, newest first. Cached for the duration of one request. */
export const listPayments = cache(async (): Promise<Payment[]> => {
  const all = await readAll();
  return all.map((x) => x.payment).reverse();
});

export const getPayment = cache(async (id: string): Promise<Payment | null> => {
  return (await listPayments()).find((p) => p.id === id) ?? null;
});

export async function listMemberPayments(memberId: string): Promise<Payment[]> {
  return (await listPayments()).filter((p) => p.memberId === memberId);
}

function nextId(existing: string[]): string {
  const max = existing.reduce((acc, id) => {
    const n = id.startsWith(ID_PREFIX) ? Number(id.slice(ID_PREFIX.length)) : NaN;
    return Number.isFinite(n) && n > acc ? n : acc;
  }, 0);
  return `${ID_PREFIX}${String(max + 1).padStart(4, "0")}`;
}

const nowStamp = () => new Date().toISOString();

export async function createPayment(input: PaymentInput): Promise<Payment> {
  return withWriteLock(async () => {
    const all = await readAll(); // fresh read inside the lock so IDs never collide
    const now = nowStamp();
    const record = {
      ...input,
      id: nextId(all.map((x) => x.payment.id)),
      nextDueDate: addDays(input.periodEnd, 1),
      createdAt: now,
      updatedAt: now,
    };
    await appendRow("Payments", toRow(record));
    return fromRow(toRow(record));
  });
}

export type CollectResult = { ok: true; payment: Payment } | { ok: false; reason: "not_found" | "too_much"; balance?: number };

/** Adds money towards an existing fee's unpaid balance. */
export async function collectBalance(
  id: string,
  receipt: { amount: number; date: string; method: string },
): Promise<CollectResult> {
  return withWriteLock(async () => {
    const found = (await readAll()).find((x) => x.payment.id === id);
    if (!found) return { ok: false, reason: "not_found" };
    const p = found.payment;
    if (receipt.amount > p.balance) return { ok: false, reason: "too_much", balance: p.balance };
    const line = `Received ${formatInr(receipt.amount)} on ${formatDate(receipt.date)} (${receipt.method}).`;
    const record = {
      ...p,
      amountPaid: p.amountPaid + receipt.amount,
      // Keep the latest receipt date, even if an older one is entered later.
      paymentDate: !p.paymentDate || receipt.date > p.paymentDate ? receipt.date : p.paymentDate,
      method: receipt.method,
      notes: [p.notes, line].filter(Boolean).join("\n").slice(0, 2000),
      updatedAt: nowStamp(),
    };
    await updateRange(`Payments!A${found.row}:${columnLetter(WIDTH)}${found.row}`, [toRow(record)]);
    return { ok: true, payment: fromRow(toRow(record)) };
  });
}

export async function deletePayment(id: string): Promise<boolean> {
  return withWriteLock(async () => {
    const tabs = await ensureSchema();
    const found = (await readAll()).find((x) => x.payment.id === id);
    if (!found) return false;
    await batchUpdate([
      {
        deleteDimension: {
          range: { sheetId: tabs.get("Payments"), dimension: "ROWS", startIndex: found.row - 1, endIndex: found.row },
        },
      },
    ]);
    return true;
  });
}

// ---------------------------------------------------------------------------
// Reminders
// ---------------------------------------------------------------------------

export type FeeReminder = {
  kind: "renewal" | "balance";
  memberId: string;
  memberName: string;
  dueDate: string;
  /** Negative = overdue. */
  daysUntil: number;
  /** Unpaid balance for "balance"; the member's last fee for this plan (a hint) for "renewal". */
  amount: number | null;
  plan: string;
  paymentId?: string;
};

/**
 * What needs collecting: unpaid balances, and renewals for members whose
 * membership has ended or ends within the reminder window. Inactive members
 * are left out. Sorted most urgent first.
 */
export function buildReminders(members: Member[], payments: Payment[], today = todayIso()): FeeReminder[] {
  const reminders: FeeReminder[] = [];
  const memberById = new Map(members.map((m) => [m.id, m]));

  for (const p of payments) {
    if (p.balance <= 0) continue;
    const member = memberById.get(p.memberId);
    // Deleted members keep their fee history, but aren't chased for money.
    if (!member || member.manualStatus === "inactive") continue;
    const dueDate = isIsoDate(p.balanceDueBy) ? p.balanceDueBy : p.periodStart;
    if (!isIsoDate(dueDate)) continue;
    const daysUntil = daysBetween(today, dueDate);
    if (daysUntil > REMINDER_WINDOW_DAYS) continue;
    reminders.push({
      kind: "balance",
      memberId: p.memberId,
      memberName: member.name,
      dueDate,
      daysUntil,
      amount: p.balance,
      plan: p.plan,
      paymentId: p.id,
    });
  }

  for (const m of members) {
    if (m.manualStatus === "inactive" || !isIsoDate(m.expiryDate)) continue;
    const dueDate = addDays(m.expiryDate, 1);
    const daysUntil = daysBetween(today, dueDate);
    if (daysUntil > REMINDER_WINDOW_DAYS) continue;
    const lastFee = payments.find((p) => p.memberId === m.id && p.plan === m.plan); // newest first
    reminders.push({
      kind: "renewal",
      memberId: m.id,
      memberName: m.name,
      dueDate,
      daysUntil,
      amount: lastFee?.amountDue ?? null,
      plan: m.plan,
    });
  }

  return reminders.sort((a, b) => a.daysUntil - b.daysUntil || a.memberName.localeCompare(b.memberName));
}
