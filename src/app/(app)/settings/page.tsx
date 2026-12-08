import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireAdmin } from "@/lib/auth/session";
import { DriveError, driveStatus, isDriveConfigured } from "@/lib/google/drive";
import { getSpreadsheetMeta, isSheetsConfigured, SheetsError } from "@/lib/google/sheets";
import { GYM_TIMEZONE } from "@/lib/time";

export const metadata: Metadata = { title: "Settings" };

type Check = { label: string; detail: string; ok: boolean; pendingLabel?: string; tone?: "warning" | "danger" };

async function sheetsCheck(): Promise<Check> {
  const label = "Google Sheets";
  if (!isSheetsConfigured()) {
    return {
      label,
      detail: "Stores members, attendance, payments and coaches. Needs GOOGLE_SHEETS_SPREADSHEET_ID and service-account credentials.",
      ok: false,
      pendingLabel: "Not connected",
    };
  }
  try {
    const meta = await getSpreadsheetMeta();
    return { label, detail: `Connected to “${meta.title}” (${meta.tabs.length} tabs).`, ok: true };
  } catch (err) {
    return {
      label,
      detail: err instanceof SheetsError ? err.message : "Couldn't reach Google Sheets.",
      ok: false,
      pendingLabel: "Error",
      tone: "danger",
    };
  }
}

async function driveCheck(): Promise<Check> {
  const label = "Google Drive";
  if (!isDriveConfigured()) {
    return {
      label,
      detail: "Stores member photos and ID documents in a private folder. Connect it with `npm run connect-drive`.",
      ok: false,
      pendingLabel: "Not connected",
    };
  }
  try {
    const s = await driveStatus();
    return { label, detail: `Uploading as ${s.account} into the private folder “${s.folder}”.`, ok: true };
  } catch (err) {
    const reconnect = err instanceof DriveError && err.kind === "reconnect";
    return {
      label,
      detail: err instanceof DriveError ? err.message : "Couldn't reach Google Drive.",
      ok: false,
      pendingLabel: reconnect ? "Reconnect needed" : "Error",
      tone: reconnect ? "warning" : "danger",
    };
  }
}

export default async function SettingsPage() {
  const admin = await requireAdmin();

  const checks: Check[] = [
    {
      label: "Admin login",
      detail: `Signed in as “${admin.username}”. Credentials come from ADMIN_USERNAME and ADMIN_PASSWORD_HASH.`,
      ok: true,
    },
    ...(await Promise.all([sheetsCheck(), driveCheck()])),
  ];

  return (
    <div className="space-y-8">
      <PageHeader title="Settings" description="System status and configuration." />

      <Card>
        <CardHeader title="Connections" icon="database" tone="info" description="Values are read from server environment variables and are never sent to the browser." />
        <ul className="divide-y divide-divider">
          {checks.map((c) => (
            <li key={c.label} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
              <div>
                <p className="font-semibold">{c.label}</p>
                <p className="mt-0.5 text-sm text-muted">{c.detail}</p>
              </div>
              <Badge tone={c.ok ? "success" : (c.tone ?? "warning")} className="self-start sm:self-center">
                {c.ok ? "Connected" : c.pendingLabel}
              </Badge>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <CardHeader title="Gym" icon="settings" tone="primary" />
        <dl className="grid gap-4 px-5 py-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Name</dt>
            <dd className="mt-0.5 font-medium">BodyFitness Gym</dd>
          </div>
          <div>
            <dt className="text-muted">Time zone</dt>
            <dd className="mt-0.5 font-medium">{GYM_TIMEZONE}</dd>
          </div>
        </dl>
      </Card>
    </div>
  );
}
