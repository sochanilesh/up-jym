"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Field, Select } from "@/components/ui/input";
import { compressImage } from "@/lib/compress-image";
import {
  DOCUMENT_MAX_PX,
  DOCUMENT_TYPES,
  MAX_DOCUMENTS,
  MAX_DOCUMENT_BYTES,
  MAX_PHOTO_BYTES,
  PHOTO_MAX_PX,
  formatBytes,
} from "@/lib/uploads";

export type DocumentItem = { id: string; label: string; mimeType: string; size: number; createdTime: string };

const RAW_LIMIT = 25 * 1024 * 1024; // refuse absurdly large picks before even trying to compress

async function prepare(file: File, kind: "photo" | "document"): Promise<Blob> {
  if (file.size > RAW_LIMIT) throw new Error("That file is too large. Pick one under 25 MB.");
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (isPdf) {
    if (kind === "photo") throw new Error("The profile photo must be an image.");
    if (file.size > MAX_DOCUMENT_BYTES) throw new Error(`PDFs must be under ${formatBytes(MAX_DOCUMENT_BYTES)}.`);
    return file;
  }
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
    throw new Error(kind === "photo" ? "Choose an image file." : "Choose an image or a PDF.");
  }
  const blob = await compressImage(file, kind === "photo" ? PHOTO_MAX_PX : DOCUMENT_MAX_PX);
  const max = kind === "photo" ? MAX_PHOTO_BYTES : MAX_DOCUMENT_BYTES;
  if (blob.size > max) throw new Error(`Even after compression the file is over ${formatBytes(max)}.`);
  return blob;
}

async function send(url: string, init: RequestInit): Promise<void> {
  const res = await fetch(url, init);
  if (res.status === 401) throw new Error("Your session has expired. Please sign in again.");
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? "Something went wrong. Please try again.");
  }
}

export function MemberFiles({
  memberId,
  memberName,
  photoUrl,
  documents,
  driveError,
}: {
  memberId: string;
  memberName: string;
  photoUrl: string | null;
  documents: DocumentItem[];
  driveError?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const photoInput = useRef<HTMLInputElement>(null);
  const docInput = useRef<HTMLInputElement>(null);
  const labelId = useId();
  const [label, setLabel] = useState<string>(DOCUMENT_TYPES[0]);
  const base = `/api/members/${memberId}/files`;

  async function upload(file: File | undefined, kind: "photo" | "document") {
    if (!file) return;
    setError(null);
    setNotice(null);
    try {
      setBusy(kind === "photo" ? "Compressing photo…" : "Preparing document…");
      const blob = await prepare(file, kind);
      setBusy("Uploading…");
      const fd = new FormData();
      fd.set("file", blob, file.name);
      fd.set("kind", kind);
      fd.set("label", kind === "photo" ? "Photo" : label);
      await send(base, { method: "POST", body: fd });
      setNotice(kind === "photo" ? "Photo saved." : `${label} uploaded (${formatBytes(blob.size)}).`);
      startTransition(() => router.refresh());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(null);
      if (photoInput.current) photoInput.current.value = "";
      if (docInput.current) docInput.current.value = "";
    }
  }

  async function remove(fileId: string, what: string) {
    setError(null);
    setNotice(null);
    setConfirmDelete(null);
    try {
      setBusy("Deleting…");
      await send(`${base}/${fileId}`, { method: "DELETE" });
      setNotice(`${what} deleted. It stays in the Google Drive trash for 30 days.`);
      startTransition(() => router.refresh());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setBusy(null);
    }
  }

  const disabled = Boolean(busy) || Boolean(driveError);
  const photoFileId = photoUrl?.split("/").pop() ?? null;

  return (
    <Card>
      <CardHeader title="Photo & ID documents" icon="idCard" tone="accent" description="Stored privately in Google Drive. Only signed-in staff can view them." />
      <div className="space-y-5 p-5">
        {driveError && <Alert tone="warning" title="Uploads are unavailable">{driveError}</Alert>}
        {error && <Alert tone="danger">{error}</Alert>}
        {notice && <Alert tone="success">{notice}</Alert>}
        {busy && (
          <p role="status" className="text-sm text-muted">
            {busy}
          </p>
        )}

        {/* Photo */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-card border border-border bg-bg">
            {photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- private, auth-checked file; next/image can't fetch it
              <img src={photoUrl} alt={`Photo of ${memberName}`} className="h-full w-full object-cover" />
            ) : (
              <span className="grid h-full w-full place-items-center text-muted">
                <Icon name="members" className="h-8 w-8" />
              </span>
            )}
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Profile photo</p>
            <p className="text-xs text-muted">JPG, PNG or WebP. Resized to {PHOTO_MAX_PX}px and compressed before upload.</p>
            <div className="flex flex-wrap gap-2">
              <input
                ref={photoInput}
                type="file"
                accept="image/*"
                className="sr-only"
                id={`${labelId}-photo`}
                onChange={(e) => upload(e.target.files?.[0], "photo")}
                disabled={disabled}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={disabled}
                onClick={() => photoInput.current?.click()}
                icon={<Icon name="plus" className="h-4 w-4" />}
              >
                {photoUrl ? "Change photo" : "Add photo"}
              </Button>
              {photoUrl && photoFileId && (
                confirmDelete === photoFileId ? (
                  <>
                    <Button type="button" variant="danger" size="sm" disabled={disabled} onClick={() => remove(photoFileId, "Photo")}>
                      Yes, remove
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmDelete(null)}>
                      Cancel
                    </Button>
                  </>
                ) : (
                  <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={() => setConfirmDelete(photoFileId)}>
                    Remove
                  </Button>
                )
              )}
            </div>
          </div>
        </div>

        {/* Documents */}
        <div className="border-t border-divider pt-5">
          <p className="text-sm font-medium">ID documents</p>
          {documents.length === 0 ? (
            <p className="mt-1 text-sm text-muted">No documents uploaded yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-divider rounded-card border border-border">
              {documents.map((d) => (
                <li key={d.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-info/10 text-[#7dd3fc]">
                      <Icon name="idCard" className="h-[18px] w-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{d.label || "Document"}</p>
                      <p className="text-xs text-muted">
                        {d.mimeType === "application/pdf" ? "PDF" : "Image"} · {formatBytes(d.size)} ·{" "}
                        {new Date(d.createdTime).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2 pl-12 sm:pl-0">
                    <a
                      href={`${base}/${d.id}`}
                      target="_blank"
                      rel="noopener"
                      className="inline-flex h-9 items-center rounded-control border border-border px-3 text-sm font-semibold hover:bg-surface-hover"
                    >
                      View
                    </a>
                    {confirmDelete === d.id ? (
                      <>
                        <Button type="button" variant="danger" size="sm" disabled={disabled} onClick={() => remove(d.id, d.label || "Document")}>
                          Yes, delete
                        </Button>
                        <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmDelete(null)}>
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={() => setConfirmDelete(d.id)} aria-label={`Delete ${d.label}`}>
                        <Icon name="trash" className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {documents.length < MAX_DOCUMENTS ? (
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="sm:w-56">
                <Field label="Document type" htmlFor={labelId}>
                  <Select id={labelId} value={label} onChange={(e) => setLabel(e.target.value)} disabled={disabled}>
                    {DOCUMENT_TYPES.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </Select>
                </Field>
              </div>
              <input
                ref={docInput}
                type="file"
                accept="image/*,application/pdf"
                className="sr-only"
                onChange={(e) => upload(e.target.files?.[0], "document")}
                disabled={disabled}
                aria-label="Choose document file"
              />
              <Button
                type="button"
                className="h-11"
                disabled={disabled}
                loading={Boolean(busy) && !driveError}
                onClick={() => docInput.current?.click()}
                icon={<Icon name="plus" className="h-4 w-4" />}
              >
                Upload document
              </Button>
            </div>
          ) : (
            <p className="mt-3 text-xs text-muted">Maximum of {MAX_DOCUMENTS} documents reached.</p>
          )}
          <p className="mt-2 text-xs text-muted">
            Images are compressed in your browser before upload. PDFs up to {formatBytes(MAX_DOCUMENT_BYTES)}.
          </p>
        </div>
      </div>
    </Card>
  );
}
