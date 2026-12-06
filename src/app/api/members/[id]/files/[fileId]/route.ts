import { revalidatePath } from "next/cache";
import { getAdmin } from "@/lib/auth/session";
import { UploadError, removeMemberFile } from "@/lib/data/member-files";
import { getMember } from "@/lib/data/members";
import { DriveError, downloadFile, getMemberFile } from "@/lib/google/drive";
import { SheetsError } from "@/lib/google/sheets";

const MEMBER_ID = /^BFG-\d{4,}$/;

/**
 * Streams a member's photo or document to the signed-in admin.
 * Drive files stay private; this route is the only way to view them.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/members/[id]/files/[fileId]">) {
  if (!(await getAdmin())) return new Response("Unauthorized", { status: 401 });
  const { id, fileId } = await ctx.params;
  if (!MEMBER_ID.test(id)) return new Response("Not found", { status: 404 });

  try {
    const member = await getMember(id);
    // The file must be attached to this member in the sheet AND tagged with them in Drive.
    if (!member || (member.photoFileId !== fileId && !member.documentFileIds.includes(fileId))) {
      return new Response("Not found", { status: 404 });
    }
    const meta = await getMemberFile(fileId, id);
    if (!meta) return new Response("Not found", { status: 404 });

    const upstream = await downloadFile(fileId);
    const download = new URL(request.url).searchParams.has("download");
    const safeName = meta.name.replace(/[^\w.\- ]+/g, "_");
    return new Response(upstream.body, {
      headers: {
        "content-type": meta.mimeType,
        "content-disposition": `${download ? "attachment" : "inline"}; filename="${safeName}"`,
        // ID documents are never cached; the profile photo may be cached briefly by this browser only.
        "cache-control": meta.kind === "photo" ? "private, max-age=300" : "private, no-store",
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; object-src 'self'",
      },
    });
  } catch (err) {
    if (err instanceof DriveError || err instanceof SheetsError) return new Response(err.message, { status: 502 });
    console.error("[files]", err);
    return new Response("Couldn't load the file.", { status: 500 });
  }
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/members/[id]/files/[fileId]">) {
  if (!(await getAdmin())) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const { id, fileId } = await ctx.params;
  if (!MEMBER_ID.test(id)) return Response.json({ error: "Unknown member." }, { status: 404 });

  try {
    await removeMemberFile(id, fileId);
    revalidatePath(`/members/${id}`);
    return Response.json({ ok: true });
  } catch (err) {
    if (err instanceof UploadError || err instanceof DriveError || err instanceof SheetsError) {
      return Response.json({ error: err.message }, { status: err instanceof UploadError ? 400 : 502 });
    }
    console.error("[files]", err);
    return Response.json({ error: "Couldn't delete the file." }, { status: 500 });
  }
}
