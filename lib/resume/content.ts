/** Structured resume content stored in `resumes.content`. */
export type ResumeContent = {
  summary?: string;
  experience?: { title: string; company?: string; location?: string; start?: string; end?: string; bullets: string[] }[];
  education?: { school: string; degree?: string; year?: string }[];
  skills?: string[];
  certifications?: string[];
};

const MAX_TEXT = 2000;

function str(value: unknown, max = 300): string | undefined {
  if (typeof value !== "string") return undefined;
  const t = value.trim().slice(0, max);
  return t || undefined;
}

function strings(value: unknown, max = 300, limit = 50): string[] {
  return Array.isArray(value) ? value.flatMap((v) => str(v, max) ?? []).slice(0, limit) : [];
}

/** Keeps only known fields with sane lengths. Returns null when the shape is unusable. */
export function parseResumeContent(value: unknown): ResumeContent | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const experience = Array.isArray(v.experience)
    ? v.experience.flatMap((e) => {
        if (!e || typeof e !== "object") return [];
        const r = e as Record<string, unknown>;
        const title = str(r.title, 200);
        if (!title) return [];
        return [{ title, company: str(r.company, 200), location: str(r.location, 200), start: str(r.start, 40), end: str(r.end, 40), bullets: strings(r.bullets, 500, 20) }];
      }).slice(0, 30)
    : undefined;
  const education = Array.isArray(v.education)
    ? v.education.flatMap((e) => {
        if (!e || typeof e !== "object") return [];
        const r = e as Record<string, unknown>;
        const school = str(r.school, 200);
        return school ? [{ school, degree: str(r.degree, 200), year: str(r.year, 20) }] : [];
      }).slice(0, 10)
    : undefined;
  return {
    summary: str(v.summary, MAX_TEXT),
    experience,
    education,
    skills: strings(v.skills, 80, 60),
    certifications: strings(v.certifications, 200, 20),
  };
}
