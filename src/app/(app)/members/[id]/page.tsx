import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AttendanceNotice } from "@/components/attendance/attendance-notice";
import { MemberAttendance } from "@/components/attendance/member-attendance";
import { MemberFees } from "@/components/fees/member-fees";
import { BackLink } from "@/components/members/back-link";
import { DeleteMemberButton } from "@/components/members/delete-member-button";
import { MemberFiles, type DocumentItem } from "@/components/members/member-files";
import { MemberStatusBadge } from "@/components/members/status-badge";
import { SheetsUnavailable } from "@/components/members/sheets-unavailable";
import { Alert } from "@/components/ui/alert";
import { LinkButton } from "@/components/ui/button";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { requireAdmin } from "@/lib/auth/session";
import { getMember, type Member } from "@/lib/data/members";
import { listMemberDocuments } from "@/lib/data/member-files";
import { listMemberPayments, type Payment } from "@/lib/data/payments";
import { listVisits, type Visit } from "@/lib/data/attendance";
import { DriveError, isDriveConfigured } from "@/lib/google/drive";
import { SheetsError } from "@/lib/google/sheets";
import { daysBetween, formatDate, formatPhone, todayIso } from "@/lib/membership";
import { deleteMemberAction } from "../actions";

export async function generateMetadata(props: PageProps<"/members/[id]">): Promise<Metadata> {
  const { id } = await props.params;
  return { title: id };
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 px-5 py-3.5 sm:grid-cols-3 sm:gap-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-sm font-medium sm:col-span-2">{children}</dd>
    </div>
  );
}

function expiryNote(m: Member): string {
  const left = daysBetween(todayIso(), m.expiryDate);
  if (Number.isNaN(left)) return "";
  if (left < 0) return `Expired ${-left} day${left === -1 ? "" : "s"} ago`;
  if (left === 0) return "Expires today";
  return `${left} day${left === 1 ? "" : "s"} left`;
}

export default async function MemberPage(props: PageProps<"/members/[id]">) {
  await requireAdmin();
  const { id } = await props.params;
  const sp = await props.searchParams;
  const saved = sp.saved === "created" ? "Member added and saved to Google Sheets." : sp.saved === "updated" ? "Changes saved." : null;

  let member: Member | null;
  try {
    member = await getMember(decodeURIComponent(id));
  } catch (err) {
    return (
      <div className="space-y-6">
        <BackLink href="/members">Members</BackLink>
        <SheetsUnavailable error={err instanceof SheetsError ? err.message : "Unexpected error."} />
      </div>
    );
  }
  if (!member) notFound();

  let documents: DocumentItem[] = [];
  let driveError: string | undefined;
  if (!isDriveConfigured()) {
    driveError = "Google Drive isn't connected. Run `npm run connect-drive` on the computer running the app.";
  } else {
    try {
      documents = (await listMemberDocuments(member)).map((d) => ({
        id: d.id,
        label: d.label,
        mimeType: d.mimeType,
        size: d.size,
        createdTime: d.createdTime,
      }));
    } catch (err) {
      driveError = err instanceof DriveError ? err.message : "Couldn't load documents from Google Drive.";
    }
  }
  let payments: Payment[] = [];
  let paymentsError: string | undefined;
  let visits: Visit[] = [];
  let visitsError: string | undefined;
  const [paymentsResult, visitsResult] = await Promise.allSettled([listMemberPayments(member.id), listVisits()]);
  if (paymentsResult.status === "fulfilled") payments = paymentsResult.value;
  else paymentsError = paymentsResult.reason instanceof SheetsError ? paymentsResult.reason.message : "Couldn't load fees.";
  if (visitsResult.status === "fulfilled") visits = visitsResult.value.filter((v) => v.memberId === member.id);
  else visitsError = visitsResult.reason instanceof SheetsError ? visitsResult.reason.message : "Couldn't load attendance.";

  const photoUrl = member.photoFileId && !driveError ? `/api/members/${member.id}/files/${member.photoFileId}` : null;

  const initials = member.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

  return (
    <div className="space-y-6">
      <BackLink href="/members">Members</BackLink>

      {saved && <Alert tone="success">{saved}</Alert>}
      <AttendanceNotice params={sp} members={[member]} />

      <Card className="card-wash p-5 sm:p-6" style={{ "--wash": "#a3e635" } as CSSProperties}>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- private, auth-checked file
            <img src={photoUrl} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover ring-1 ring-white/10" />
          ) : (
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-primary/15 font-display text-2xl font-bold text-primary ring-1 ring-inset ring-primary/20">
              {initials || "?"}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold sm:text-3xl">{member.name}</h1>
              <MemberStatusBadge status={member.status} />
            </div>
            <p className="tabular mt-1 text-sm text-muted">
              {member.id} · Joined {formatDate(member.joiningDate)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <LinkButton href={`tel:+91${member.phone}`} variant="secondary" icon={<Icon name="phone" className="h-4 w-4" />}>
              Call
            </LinkButton>
            <LinkButton href={`/members/${member.id}/edit`} icon={<Icon name="edit" className="h-4 w-4" />}>
              Edit
            </LinkButton>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Membership" icon="idCard" tone="primary" />
          <dl className="divide-y divide-divider">
            <Row label="Plan">{member.plan}</Row>
            <Row label="Start date">{formatDate(member.startDate)}</Row>
            <Row label="Valid until">
              {formatDate(member.expiryDate)}
              <span className="ml-2 text-muted">{expiryNote(member)}</span>
            </Row>
            <Row label="Status">
              <MemberStatusBadge status={member.status} />
            </Row>
          </dl>
        </Card>

        <Card>
          <CardHeader title="Contact" icon="phone" tone="info" />
          <dl className="divide-y divide-divider">
            <Row label="Mobile">
              <span className="tabular">{formatPhone(member.phone)}</span>
            </Row>
            <Row label="Address">{member.address || <span className="text-muted">Not added</span>}</Row>
            <Row label="Emergency contact">
              {member.emergencyName || member.emergencyPhone ? (
                <>
                  {member.emergencyName}
                  {member.emergencyPhone && <span className="tabular block text-muted">{formatPhone(member.emergencyPhone)}</span>}
                </>
              ) : (
                <span className="text-muted">Not added</span>
              )}
            </Row>
          </dl>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <MemberAttendance member={member} visits={visits} today={todayIso()} error={visitsError} />
        <MemberFees memberId={member.id} payments={payments} error={paymentsError} />
      </div>

      {member.notes && (
        <Card>
          <CardHeader title="Notes" icon="edit" tone="neutral" />
          <p className="whitespace-pre-line px-5 py-4 text-sm">{member.notes}</p>
        </Card>
      )}

      <MemberFiles
        memberId={member.id}
        memberName={member.name}
        photoUrl={photoUrl}
        documents={documents}
        driveError={driveError}
      />

      <Card className="card-wash" style={{ "--wash": "#ef4444" } as CSSProperties}>
        <CardHeader title="Delete member" icon="trash" tone="danger" />
        <CardBody className="text-sm text-muted">
          Removes this member&apos;s row from Google Sheets and moves their photo and documents to the Google Drive trash.
        </CardBody>
        <CardFooter className="justify-end">
          <DeleteMemberButton name={member.name} action={deleteMemberAction.bind(null, member.id)} />
        </CardFooter>
      </Card>
    </div>
  );
}
