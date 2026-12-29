import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { isUuid } from "@/lib/format";
import { parseResumeContent } from "@/lib/resume/content";
import { hasResumeContent, renderResumePdf } from "@/lib/resume/pdf";
import { createClient } from "@/lib/supabase/server";

/** Downloads the signed-in seeker's own resume as a PDF. */
export async function GET(_request: Request, ctx: RouteContext<"/app/resumes/[id]/pdf">) {
  const user = await getCurrentUser();
  if (!user || user.role !== "seeker") return NextResponse.json({ error: "Sign in again." }, { status: 401 });
  const { id } = await ctx.params;
  if (!isUuid(id)) return NextResponse.json({ error: "Resume not found." }, { status: 404 });

  const supabase = await createClient();
  const [{ data: resume }, { data: profile }, { data: seeker }] = await Promise.all([
    supabase.from("resumes").select("title, content, resume_text, tailored_for_title").eq("id", id).eq("seeker_id", user.id).maybeSingle(),
    supabase.from("profiles").select("location, phone").eq("id", user.id).maybeSingle(),
    supabase.from("seeker_profiles").select("desired_title, linkedin_url").eq("id", user.id).maybeSingle(),
  ]);
  if (!resume) return NextResponse.json({ error: "Resume not found." }, { status: 404 });

  const content = parseResumeContent(resume.content) ?? {};
  if (!hasResumeContent(content) && !resume.resume_text?.trim()) {
    return NextResponse.json({ error: "Add some content to this resume before exporting it." }, { status: 422 });
  }

  const pdf = renderResumePdf({
    name: user.fullName ?? resume.title,
    headline: resume.tailored_for_title ?? seeker?.desired_title ?? null,
    contact: [user.email, profile?.phone, profile?.location, seeker?.linkedin_url].filter((v): v is string => Boolean(v)),
    content,
    resumeText: resume.resume_text,
  });
  const fileName = `${resume.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "resume"}.pdf`;
  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
