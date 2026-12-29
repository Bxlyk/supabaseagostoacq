import "server-only";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { parseResumeContent, type ResumeContent } from "@/lib/resume/content";
import { loadError } from "@/lib/seeker/unavailable";
import type { SectionHealth } from "@/lib/ai/types";

export type ResumeFeedback = {
  summary: string | null;
  strengths: string[];
  improvements: string[];
  sections: Partial<Record<"summary" | "experience" | "skills" | "education", SectionHealth>>;
};

export type ResumeVersion = {
  id: string;
  title: string;
  source: string;
  isPrimary: boolean;
  fileName: string | null;
  hasFile: boolean;
  extractionStatus: string;
  extractionError: string | null;
  content: ResumeContent;
  resumeText: string | null;
  score: number | null;
  grade: string | null;
  feedback: ResumeFeedback | null;
  scoredAt: string | null;
  tailoredForTitle: string | null;
  updatedAt: string;
};

export type ResumesData = {
  error: string | null;
  resumes: ResumeVersion[];
  fullName: string | null;
  location: string | null;
  desiredTitle: string | null;
};

export async function loadResumes(userId: string, fullName: string | null): Promise<ResumesData> {
  const supabase = await createClient();
  const [{ data, error }, seeker, profile] = await Promise.all([
    supabase
      .from("resumes")
      .select(
        "id, title, source, is_primary, file_name, file_path, extraction_status, extraction_error, content, resume_text, ai_score, ai_grade, ai_feedback, scored_at, tailored_for_title, updated_at",
      )
      .order("is_primary", { ascending: false })
      .order("updated_at", { ascending: false }),
    supabase.from("seeker_profiles").select("desired_title").eq("id", userId).maybeSingle(),
    supabase.from("profiles").select("location").eq("id", userId).maybeSingle(),
  ]);

  if (error) {
    return { error: loadError(error, "Could not load your resumes."), resumes: [], fullName, location: null, desiredTitle: null };
  }

  return {
    error: null,
    resumes: (data ?? []).map((row) => ({
      id: row.id,
      title: row.title,
      source: row.source,
      isPrimary: row.is_primary,
      fileName: row.file_name,
      hasFile: Boolean(row.file_path),
      extractionStatus: row.extraction_status,
      extractionError: row.extraction_error,
      content: parseResumeContent(row.content) ?? {},
      resumeText: row.resume_text,
      score: row.ai_score,
      grade: row.ai_grade,
      feedback: parseFeedback(row.ai_feedback),
      scoredAt: row.scored_at,
      tailoredForTitle: row.tailored_for_title,
      updatedAt: row.updated_at,
    })),
    fullName,
    location: profile.data?.location ?? null,
    desiredTitle: seeker.data?.desired_title ?? null,
  };
}

function parseFeedback(value: Json | null): ResumeFeedback | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const sectionsRaw = row.sections && typeof row.sections === "object" && !Array.isArray(row.sections) ? (row.sections as Record<string, unknown>) : {};
  const sections: ResumeFeedback["sections"] = {};
  for (const key of ["summary", "experience", "skills", "education"] as const) {
    const health = sectionsRaw[key];
    if (health === "good" || health === "needs_work" || health === "missing") sections[key] = health;
  }
  return {
    summary: typeof row.summary === "string" ? row.summary : null,
    strengths: Array.isArray(row.strengths) ? row.strengths.filter((item): item is string => typeof item === "string") : [],
    improvements: Array.isArray(row.improvements) ? row.improvements.filter((item): item is string => typeof item === "string") : [],
    sections,
  };
}
