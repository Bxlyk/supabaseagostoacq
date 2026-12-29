import { NextResponse } from "next/server";
import { exportResumePdf } from "@/lib/actions/seeker-workspace";
import { getCurrentUser } from "@/lib/auth/session";

/** Downloads the signed-in seeker's own resume as a PDF. */
export async function GET(_request: Request, ctx: RouteContext<"/app/resumes/[id]/pdf">) {
  const user = await getCurrentUser();
  if (!user || user.role !== "seeker") return NextResponse.json({ error: "Sign in again." }, { status: 401 });
  const { id } = await ctx.params;
  const result = await exportResumePdf(id);
  if (!result.ok) {
    const status = result.error === "Resume not found." ? 404 : 422;
    return NextResponse.json({ error: result.error }, { status });
  }
  const { fileName, mimeType, base64 } = result.data;
  return new Response(new Uint8Array(Buffer.from(base64, "base64")), {
    headers: {
      "Content-Type": mimeType,
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
