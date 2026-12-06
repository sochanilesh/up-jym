import "server-only";
import { GoogleConfigError, SCOPES, getAccessToken } from "./auth";

/**
 * Thin, dependency-free Google Sheets client.
 *
 * - All writes use valueInputOption=RAW, so text such as "=SUM(...)" typed
 *   into a form is stored as plain text, never executed as a formula.
 * - Writes go through `withWriteLock` so two saves from this server can't
 *   race each other (e.g. two new members getting the same ID).
 */

const API = "https://sheets.googleapis.com/v4/spreadsheets";

export class SheetsError extends Error {
  constructor(
    message: string,
    readonly kind: "config" | "access" | "not_found" | "schema" | "network" | "api",
  ) {
    super(message);
  }
}

export function spreadsheetId(): string {
  const id = process.env.GOOGLE_SHEETS_SPREADSHEET_ID?.trim();
  if (!id) throw new SheetsError("GOOGLE_SHEETS_SPREADSHEET_ID is not set.", "config");
  return id;
}

export function isSheetsConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_SHEETS_SPREADSHEET_ID?.trim() &&
      process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() &&
      process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim(),
  );
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let token: string;
  try {
    token = await getAccessToken([SCOPES.sheets]);
  } catch (err) {
    if (err instanceof GoogleConfigError) throw new SheetsError(err.message, "config");
    console.error("[sheets] token request failed:", describeNetworkError(err));
    throw new SheetsError("Couldn't reach Google to sign in. Check the internet connection.", "network");
  }

  let res: Response;
  try {
    res = await fetch(`${API}/${spreadsheetId()}${path}`, {
      ...init,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...init.headers },
      cache: "no-store",
    });
  } catch (err) {
    console.error("[sheets] request failed:", describeNetworkError(err));
    throw new SheetsError("Couldn't reach Google Sheets. Check the internet connection.", "network");
  }

  if (res.ok) return (await res.json()) as T;

  const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  const detail = body.error?.message ?? `HTTP ${res.status}`;
  if (res.status === 403) {
    throw new SheetsError(
      `The app can't open the spreadsheet. Share it with ${process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL} as an Editor.`,
      "access",
    );
  }
  if (res.status === 404) {
    throw new SheetsError("Spreadsheet not found. Check GOOGLE_SHEETS_SPREADSHEET_ID.", "not_found");
  }
  console.error("[sheets]", res.status, detail);
  throw new SheetsError(`Google Sheets returned an error: ${detail}`, "api");
}

/** fetch() hides the real reason (DNS, TLS, timeout…) in `cause`. */
function describeNetworkError(err: unknown): string {
  const parts: string[] = [];
  let e: unknown = err;
  for (let i = 0; e && i < 4; i++) {
    const x = e as { name?: string; message?: string; code?: string };
    parts.push([x.name, x.code, x.message].filter(Boolean).join(" "));
    e = (e as { cause?: unknown }).cause;
  }
  return parts.join(" <- ");
}

const enc = (range: string) => encodeURIComponent(range);

export type SheetMeta = { title: string; tabs: { title: string; sheetId: number }[] };

export async function getSpreadsheetMeta(): Promise<SheetMeta> {
  const data = await request<{
    properties: { title: string };
    sheets: { properties: { title: string; sheetId: number } }[];
  }>("?fields=properties.title,sheets.properties(title,sheetId)");
  return {
    title: data.properties.title,
    tabs: data.sheets.map((s) => ({ title: s.properties.title, sheetId: s.properties.sheetId })),
  };
}

/** Returns rows as arrays of strings (missing trailing cells become ""). */
export async function getRows(range: string, width: number): Promise<string[][]> {
  const data = await request<{ values?: unknown[][] }>(`/values/${enc(range)}?majorDimension=ROWS`);
  return (data.values ?? []).map((row) =>
    Array.from({ length: width }, (_, i) => (row[i] == null ? "" : String(row[i]))),
  );
}

export async function batchGetRows(ranges: string[]): Promise<string[][][]> {
  const qs = ranges.map((r) => `ranges=${enc(r)}`).join("&");
  const data = await request<{ valueRanges: { values?: unknown[][] }[] }>(`/values:batchGet?${qs}`);
  return data.valueRanges.map((vr) => (vr.values ?? []).map((row) => row.map((c) => (c == null ? "" : String(c)))));
}

export async function appendRow(tab: string, values: string[]): Promise<void> {
  await request(`/values/${enc(`${tab}!A1`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
    method: "POST",
    body: JSON.stringify({ values: [values] }),
  });
}

export async function updateRange(range: string, rows: string[][]): Promise<void> {
  await request(`/values/${enc(range)}?valueInputOption=RAW`, {
    method: "PUT",
    body: JSON.stringify({ values: rows }),
  });
}

export async function batchUpdate(requests: unknown[]): Promise<void> {
  await request(":batchUpdate", { method: "POST", body: JSON.stringify({ requests }) });
}

/** Column letter for a 1-based index (1 → A, 27 → AA). */
export function columnLetter(n: number): string {
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

let writeQueue: Promise<unknown> = Promise.resolve();

/** Serialise writes within this server process. */
export function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(fn, fn);
  writeQueue = run.catch(() => undefined);
  return run;
}
