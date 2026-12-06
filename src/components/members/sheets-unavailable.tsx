import { Alert } from "@/components/ui/alert";
import { LinkButton } from "@/components/ui/button";

/** Shown in place of member data when Google Sheets isn't set up or can't be reached. */
export function SheetsUnavailable({ error }: { error?: string }) {
  return (
    <Alert
      tone={error ? "danger" : "info"}
      title={error ? "Couldn't load data from Google Sheets" : "Google Sheets isn't connected yet"}
      action={
        <LinkButton href="/settings" variant="secondary" size="sm">
          View setup
        </LinkButton>
      }
    >
      {error ?? "Member records are stored in Google Sheets. Add the spreadsheet ID and service-account key to the server environment to start."}
    </Alert>
  );
}
