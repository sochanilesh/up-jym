import { revalidatePath } from "next/cache";
import { getAdmin } from "@/lib/auth/session";
import { UploadError, addMemberFile } from "@/lib/data/member-files";
import { DriveError } from "@/lib/google/drive";
import { SheetsError } from "@/lib/google/sheets";

const MEMBER_ID = /^BFG-\d{4,}$/;

/** Upload a member photo or ID document. Body: multipart form with `file`, `kind`, `label`. */
export async function POST(request: Request, ctx: RouteContext<"/api/members/[id]/files">) {
  if (!(await getAdmin())) return Response.json({ error: "Please sign in again." }, { status: 401 });

  const { id } = await ctx.params;
  if (!MEMBER_ID.test(id)) return Response.json({ error: "Unknown member." }, { status: 404 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "The upload didn't arrive in one piece. Try again." }, { status: 400 });
  }
  const file = form.get("file");
  const kind = form.get("kind") === "photo" ? "photo" : "document";
  const label = String(form.get("label") ?? "");
  if (!(file instanceof File)) return Response.json({ error: "Choose a file to upload." }, { status: 400 });

  try {
    const saved = await addMemberFile({ memberId: id, kind, label, data: new Uint8Array(await file.arrayBuffer()) });
    revalidatePath(`/members/${id}`);
    return Response.json({ id: saved.id });
  } catch (err) {
    if (err instanceof UploadError || err instanceof DriveError || err instanceof SheetsError) {
      return Response.json({ error: err.message }, { status: err instanceof UploadError ? 400 : 502 });
    }
    console.error("[upload]", err);
    return Response.json({ error: "Upload failed. Please try again." }, { status: 500 });
  }
}
