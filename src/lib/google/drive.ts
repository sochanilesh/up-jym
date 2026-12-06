import "server-only";

/**
 * Google Drive access for member photos and ID documents.
 *
 * Uploads run as the gym's own Google account (OAuth refresh token from
 * `npm run connect-drive`), because service accounts have no Drive storage.
 * The token only has the `drive.file` scope: the app can see files it
 * created, nothing else in that Drive.
 *
 * Files are never made public. The browser gets them only through
 * /api/members/[id]/files/[fileId], which checks the admin session.
 */

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";

export class DriveError extends Error {
  constructor(
    message: string,
    readonly kind: "config" | "reconnect" | "not_found" | "network" | "api",
  ) {
    super(message);
  }
}

export function isDriveConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() &&
      process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim() &&
      process.env.GOOGLE_OAUTH_REFRESH_TOKEN?.trim() &&
      process.env.GOOGLE_DRIVE_FOLDER_ID?.trim(),
  );
}

export function driveFolderId(): string {
  const id = process.env.GOOGLE_DRIVE_FOLDER_ID?.trim();
  if (!id) throw new DriveError("GOOGLE_DRIVE_FOLDER_ID is not set. Run `npm run connect-drive`.", "config");
  return id;
}

const RECONNECT =
  "Google Drive needs to be reconnected. On the computer running the app, run `npm run connect-drive -- <client_secret.json>` and restart it.";

let cached: { token: string; expiresAt: number } | null = null;

async function accessToken(): Promise<string> {
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token;
  if (!isDriveConfigured()) {
    throw new DriveError("Google Drive isn't connected yet. Run `npm run connect-drive`.", "config");
  }
  let res: Response;
  try {
    res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_OAUTH_CLIENT_ID!.trim(),
        client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET!.trim(),
        refresh_token: process.env.GOOGLE_OAUTH_REFRESH_TOKEN!.trim(),
        grant_type: "refresh_token",
      }),
      cache: "no-store",
    });
  } catch (err) {
    console.error("[drive] token request failed:", (err as { cause?: { code?: string } }).cause?.code ?? err);
    throw new DriveError("Couldn't reach Google. Check the internet connection.", "network");
  }
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !body.access_token) {
    // invalid_grant = token expired (7 days in Testing mode) or access was revoked.
    if (body.error === "invalid_grant") throw new DriveError(RECONNECT, "reconnect");
    throw new DriveError(`Google Drive sign-in failed (${body.error ?? res.status}).`, "config");
  }
  cached = { token: body.access_token, expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000 };
  return cached.token;
}

async function call(url: string, init: RequestInit = {}): Promise<Response> {
  const token = await accessToken();
  let res: Response;
  try {
    res = await fetch(url, { ...init, headers: { authorization: `Bearer ${token}`, ...init.headers }, cache: "no-store" });
  } catch (err) {
    console.error("[drive] request failed:", (err as { cause?: { code?: string } }).cause?.code ?? err);
    throw new DriveError("Couldn't reach Google Drive. Check the internet connection.", "network");
  }
  if (res.ok) return res;
  const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  if (res.status === 401) {
    cached = null;
    throw new DriveError(RECONNECT, "reconnect");
  }
  if (res.status === 404) throw new DriveError("File not found in Google Drive.", "not_found");
  console.error("[drive]", res.status, body.error?.message);
  throw new DriveError(`Google Drive returned an error: ${body.error?.message ?? res.status}`, "api");
}

export type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  createdTime: string;
  memberId: string;
  kind: string;
  label: string;
};

const FIELDS = "id,name,mimeType,size,createdTime,parents,trashed,appProperties";

type RawFile = {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  createdTime: string;
  parents?: string[];
  trashed?: boolean;
  appProperties?: Record<string, string>;
};

function toFile(f: RawFile): DriveFile {
  return {
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    size: Number(f.size ?? 0),
    createdTime: f.createdTime,
    memberId: f.appProperties?.memberId ?? "",
    kind: f.appProperties?.kind ?? "",
    label: f.appProperties?.label ?? "",
  };
}

/** Upload into the private folder, tagged with the member it belongs to. */
export async function uploadFile(opts: {
  name: string;
  mimeType: string;
  data: Uint8Array;
  memberId: string;
  kind: "photo" | "document";
  label?: string;
}): Promise<DriveFile> {
  const boundary = `bfg${crypto.randomUUID().replace(/-/g, "")}`;
  const meta = {
    name: opts.name,
    mimeType: opts.mimeType,
    parents: [driveFolderId()],
    appProperties: { memberId: opts.memberId, kind: opts.kind, label: opts.label ?? "" },
  };
  const body = Buffer.concat([
    Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
        `--${boundary}\r\nContent-Type: ${opts.mimeType}\r\n\r\n`,
    ),
    Buffer.from(opts.data),
    Buffer.from(`\r\n--${boundary}--`),
  ]);
  const res = await call(`${UPLOAD}?uploadType=multipart&fields=${FIELDS}`, {
    method: "POST",
    headers: { "content-type": `multipart/related; boundary=${boundary}` },
    body,
  });
  return toFile((await res.json()) as RawFile);
}

/**
 * Metadata for a file — but only if it lives in our folder and belongs to
 * `memberId`. The spreadsheet can be edited by hand, so we never trust a file
 * ID from it on its own.
 */
export async function getMemberFile(fileId: string, memberId: string): Promise<DriveFile | null> {
  if (!/^[\w-]{10,200}$/.test(fileId)) return null;
  try {
    const res = await call(`${API}/files/${fileId}?fields=${FIELDS}`);
    const f = (await res.json()) as RawFile;
    if (f.trashed || !f.parents?.includes(driveFolderId()) || f.appProperties?.memberId !== memberId) return null;
    return toFile(f);
  } catch (err) {
    if (err instanceof DriveError && err.kind === "not_found") return null;
    throw err;
  }
}

export async function downloadFile(fileId: string): Promise<Response> {
  return call(`${API}/files/${fileId}?alt=media`);
}

/** Moves a file to the Drive trash (recoverable for 30 days). */
export async function trashFile(fileId: string): Promise<void> {
  try {
    await call(`${API}/files/${fileId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ trashed: true }),
    });
  } catch (err) {
    if (err instanceof DriveError && err.kind === "not_found") return;
    throw err;
  }
}

export async function driveStatus(): Promise<{ account: string; folder: string }> {
  const [about, folder] = await Promise.all([
    call(`${API}/about?fields=user(emailAddress)`).then((r) => r.json() as Promise<{ user?: { emailAddress?: string } }>),
    call(`${API}/files/${driveFolderId()}?fields=name,trashed`).then((r) => r.json() as Promise<{ name: string; trashed?: boolean }>),
  ]);
  if (folder.trashed) throw new DriveError("The upload folder is in the Drive trash. Restore it or run `npm run connect-drive` again.", "config");
  return { account: about.user?.emailAddress ?? "Google account", folder: folder.name };
}
