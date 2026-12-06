import "server-only";
import {
  SheetsError,
  batchGetRows,
  batchUpdate,
  columnLetter,
  getSpreadsheetMeta,
  updateRange,
  withWriteLock,
} from "@/lib/google/sheets";

/**
 * The spreadsheet layout. Each tab has a fixed header row; the app reads and
 * writes columns by position, so the order here is the contract.
 *
 * New columns may be appended at the end later — existing ones must not be
 * reordered once a tab holds data.
 */
export const TABS = {
  Members: [
    "Member ID",
    "Name",
    "Phone",
    "Address",
    "Emergency Contact Name",
    "Emergency Contact Phone",
    "Joining Date",
    "Plan",
    "Start Date",
    "Expiry Date",
    "Status",
    "Photo File ID",
    "Document File IDs",
    "Notes",
    "Created At",
    "Updated At",
  ],
  Attendance: ["Attendance ID", "Member ID", "Member Name", "Date", "Check In", "Check Out", "Duration (min)"],
  Payments: [
    "Payment ID",
    "Member ID",
    "Member Name",
    "Amount Due",
    "Amount Paid",
    "Payment Date",
    "Method",
    "Status",
    "Next Due Date",
    "Notes",
    "Created At",
    "Plan",
    "Period Start",
    "Period End",
    "Balance Due By",
    "Updated At",
  ],
  Coaches: [
    "Coach ID",
    "Name",
    "Phone",
    "Email",
    "Specialty",
    "Available Days",
    "Time Slots",
    "Assigned Members",
    "Status",
    "Created At",
  ],
  Settings: ["Key", "Value"],
} as const satisfies Record<string, readonly string[]>;

export type TabName = keyof typeof TABS;

export function tabRange(tab: TabName, fromRow = 1): string {
  return `${tab}!A${fromRow}:${columnLetter(TABS[tab].length)}`;
}

let ready: Promise<Map<TabName, number>> | null = null;

/**
 * Makes sure every tab exists with the right header row. Runs once per server
 * process (and again after a failure). Returns each tab's numeric sheetId,
 * which row deletes need.
 */
export function ensureSchema(): Promise<Map<TabName, number>> {
  if (!ready) {
    ready = withWriteLock(setup).catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

async function setup(): Promise<Map<TabName, number>> {
  const names = Object.keys(TABS) as TabName[];
  let meta = await getSpreadsheetMeta();

  const missing = names.filter((n) => !meta.tabs.some((t) => t.title === n));
  if (missing.length) {
    await batchUpdate(
      missing.map((title) => ({
        addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } },
      })),
    );
    meta = await getSpreadsheetMeta();
  }

  // Read each tab's header row plus the first data row (to know if it holds data).
  const firstRows = await batchGetRows(names.map((n) => `${n}!A1:${columnLetter(TABS[n].length + 5)}2`));

  for (const [i, name] of names.entries()) {
    const expected = [...TABS[name]] as string[];
    const [header = [], firstData] = firstRows[i];
    const current = header.map((h) => h.trim());
    const hasData = Boolean(firstData?.some((c) => c.trim() !== ""));
    const matches = expected.every((h, j) => current[j] === h);

    if (matches) continue;

    const isPrefix = current.filter(Boolean).length > 0 && current.every((h, j) => h === "" || h === expected[j]);
    if (!hasData || isPrefix) {
      await updateRange(`${name}!A1:${columnLetter(expected.length)}1`, [expected]);
      continue;
    }
    throw new SheetsError(
      `The "${name}" tab's header row doesn't match what the app expects, so nothing was written. Restore row 1 to: ${expected.join(", ")}.`,
      "schema",
    );
  }

  return new Map(
    names.map((n) => [n, meta.tabs.find((t) => t.title === n)!.sheetId] as const),
  );
}
