import "server-only";
import { DriveError, getMemberFile, trashFile, uploadFile, type DriveFile } from "@/lib/google/drive";
import { todayIso } from "@/lib/membership";
import { DOCUMENT_TYPES, MAX_DOCUMENTS, MAX_DOCUMENT_BYTES, MAX_PHOTO_BYTES, formatBytes } from "@/lib/uploads";
import { getMemberFresh, setMemberFiles, type Member } from "./members";

export class UploadError extends Error {}

/** Real file type from the first bytes — never trust the browser's MIME type or file name. */
export function sniffType(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | "application/pdf" | null {
  const b = bytes;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  )
    return "image/webp";
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return "application/pdf";
  return null;
}

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

const stamp = () => todayIso();

async function requireMember(id: string): Promise<Member> {
  const m = await getMemberFresh(id);
  if (!m) throw new UploadError("This member no longer exists.");
  return m;
}

export async function addMemberFile(opts: {
  memberId: string;
  kind: "photo" | "document";
  label: string;
  data: Uint8Array;
}): Promise<DriveFile> {
  const { memberId, kind, data } = opts;
  const max = kind === "photo" ? MAX_PHOTO_BYTES : MAX_DOCUMENT_BYTES;
  if (data.byteLength === 0) throw new UploadError("The file is empty.");
  if (data.byteLength > max) throw new UploadError(`The file is too large. The limit is ${formatBytes(max)}.`);

  const type = sniffType(data);
  if (!type || (kind === "photo" && type === "application/pdf")) {
    throw new UploadError(kind === "photo" ? "Use a JPG, PNG or WebP image." : "Use a JPG, PNG or WebP image, or a PDF.");
  }
  const label = kind === "document" ? (DOCUMENT_TYPES as readonly string[]).includes(opts.label) ? opts.label : "Other" : "Photo";

  const member = await requireMember(memberId);
  if (kind === "document" && member.documentFileIds.length >= MAX_DOCUMENTS) {
    throw new UploadError(`A member can have up to ${MAX_DOCUMENTS} documents. Delete one first.`);
  }

  const file = await uploadFile({
    name: `${memberId} – ${label} – ${stamp()}.${EXT[type]}`,
    mimeType: type,
    data,
    memberId,
    kind,
    label,
  });

  try {
    await setMemberFiles(memberId, (m) =>
      kind === "photo"
        ? { photoFileId: file.id, documentFileIds: m.documentFileIds }
        : { photoFileId: m.photoFileId, documentFileIds: [...m.documentFileIds, file.id] },
    );
  } catch (err) {
    await trashFile(file.id).catch(() => undefined); // don't leave an orphan in Drive
    throw err;
  }

  // Replacing a photo: the old one goes to the Drive trash.
  if (kind === "photo" && member.photoFileId && member.photoFileId !== file.id) {
    await trashFile(member.photoFileId).catch((e) => console.error("[files] couldn't trash old photo", e));
  }
  return file;
}

export async function removeMemberFile(memberId: string, fileId: string): Promise<void> {
  const member = await requireMember(memberId);
  const isPhoto = member.photoFileId === fileId;
  if (!isPhoto && !member.documentFileIds.includes(fileId)) throw new UploadError("That file isn't attached to this member.");

  await setMemberFiles(memberId, (m) => ({
    photoFileId: m.photoFileId === fileId ? "" : m.photoFileId,
    documentFileIds: m.documentFileIds.filter((id) => id !== fileId),
  }));
  const owned = await getMemberFile(fileId, memberId);
  if (owned) await trashFile(fileId);
}

/** Metadata for every document of a member, skipping any that no longer exist. */
export async function listMemberDocuments(member: Member): Promise<DriveFile[]> {
  const files = await Promise.all(member.documentFileIds.map((id) => getMemberFile(id, member.id)));
  return files.filter((f): f is DriveFile => f !== null);
}

/** Used when a member is deleted. Best effort: a Drive hiccup must not block the delete. */
export async function trashAllMemberFiles(member: Member): Promise<void> {
  const ids = [member.photoFileId, ...member.documentFileIds].filter(Boolean);
  await Promise.all(
    ids.map(async (id) => {
      try {
        if (await getMemberFile(id, member.id)) await trashFile(id);
      } catch (err) {
        if (!(err instanceof DriveError)) throw err;
        console.error("[files] couldn't trash", id, err.message);
      }
    }),
  );
}
