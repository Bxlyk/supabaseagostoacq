"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Plus } from "lucide-react";
import {
  createResume,
  deleteResume,
  getResumeFileUrl,
  scoreResume,
  setPrimaryResume,
  updateResume,
} from "@/lib/actions/resumes";
import type { ResumeContent } from "@/lib/resume/content";
import type { ResumeVersion } from "@/lib/seeker/resumes-data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { MatchRing } from "@/components/space/seeker-jobs/match-ring";
import { ResumeUploadCompact, ResumeUploadEmpty } from "@/components/space/seeker-resumes/resume-upload";

const SECTION_LABELS = {
  summary: "Summary",
  experience: "Experience",
  skills: "Skills",
  education: "Education",
} as const;

function healthLabel(health: string | undefined): { label: string; className: string } {
  switch (health) {
    case "good":
      return { label: "Strong", className: "bg-mint/15 text-mint" };
    case "needs_work":
      return { label: "To improve", className: "bg-chart-4/15 text-chart-4" };
    case "missing":
      return { label: "Missing", className: "bg-destructive/10 text-destructive" };
    default:
      return { label: "Not scored", className: "bg-muted text-muted-foreground" };
  }
}

function healthValue(health: string | undefined): number {
  if (health === "good") return 100;
  if (health === "needs_work") return 55;
  if (health === "missing") return 15;
  return 0;
}

export function ResumeWorkspace({
  resumes,
  selectedId,
  fullName,
  location,
  desiredTitle,
}: {
  resumes: ResumeVersion[];
  selectedId: string | null;
  fullName: string | null;
  location: string | null;
  desiredTitle: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const selected = resumes.find((resume) => resume.id === selectedId) ?? resumes[0] ?? null;
  const [draftTitle, setDraftTitle] = useState(selected?.title ?? "");
  const [draft, setDraft] = useState<ResumeContent>(selected?.content ?? {});

  const key = selected?.id ?? "none";
  const [synced, setSynced] = useState(key);
  if (synced !== key) {
    setSynced(key);
    setDraftTitle(selected?.title ?? "");
    setDraft(selected?.content ?? {});
  }

  const sections = useMemo(
    () =>
      (["summary", "experience", "skills", "education"] as const).map((id) => ({
        id,
        label: SECTION_LABELS[id],
        health: selected?.feedback?.sections[id],
      })),
    [selected],
  );

  const run = (work: () => Promise<void>) => {
    startTransition(async () => {
      await work();
      router.refresh();
    });
  };

  const addVersion = () =>
    run(async () => {
      const result = await createResume({
        title: "New resume",
        content: { summary: "", experience: [], education: [], skills: [], certifications: [] },
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      router.push(`/app/resumes?id=${result.data.resumeId}`);
    });

  const save = () => {
    if (!selected) return;
    run(async () => {
      const result = await updateResume(selected.id, { title: draftTitle, content: draft });
      if (!result.ok) toast.error(result.error);
      else toast.success("Resume saved.");
    });
  };

  const score = () => {
    if (!selected) return;
    run(async () => {
      const result = await scoreResume(selected.id);
      if (!result.ok) toast.error(result.error);
      else toast.success(`Scored ${result.data.score} · Grade ${result.data.grade}`);
    });
  };

  const makePrimary = () => {
    if (!selected) return;
    run(async () => {
      const result = await setPrimaryResume(selected.id);
      if (!result.ok) toast.error(result.error);
      else toast.success("Primary resume updated.");
    });
  };

  const remove = () => {
    if (!selected) return;
    run(async () => {
      const result = await deleteResume(selected.id);
      if (!result.ok) toast.error(result.error);
      else {
        toast.success("Resume deleted.");
        router.push("/app/resumes");
      }
    });
  };

  const exportPdf = () => {
    if (!selected) return;
    startTransition(async () => {
      const dirty = draftTitle !== selected.title || JSON.stringify(draft) !== JSON.stringify(selected.content);
      if (dirty) {
        const saved = await updateResume(selected.id, { title: draftTitle, content: draft });
        if (!saved.ok) {
          toast.error(saved.error);
          return;
        }
        router.refresh();
      }
      try {
        const response = await fetch(`/app/resumes/${selected.id}/pdf`);
        if (!response.ok || !response.headers.get("content-type")?.includes("application/pdf")) {
          const body = (await response.json().catch(() => null)) as { error?: string } | null;
          toast.error(body?.error ?? "Could not export this resume.");
          return;
        }
        const name = /filename="([^"]+)"/.exec(response.headers.get("content-disposition") ?? "")?.[1] ?? "resume.pdf";
        const url = URL.createObjectURL(await response.blob());
        const link = document.createElement("a");
        link.href = url;
        link.download = name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
        toast.success("PDF downloaded.");
      } catch {
        toast.error("Could not export this resume.");
      }
    });
  };

  const openFile = () => {
    if (!selected) return;
    startTransition(async () => {
      const result = await getResumeFileUrl(selected.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      window.open(result.data.url, "_blank", "noopener,noreferrer");
    });
  };

  if (resumes.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <Header />
        <ResumeUploadEmpty />
        <Button type="button" variant="outline" onClick={addVersion} disabled={pending} className="w-fit rounded-full cursor-pointer">
          <Plus className="size-4" />
          Start a blank resume
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Header />

      <div className="flex flex-wrap items-center gap-2">
        {resumes.map((resume) => {
          const active = resume.id === selected?.id;
          return (
            <Button
              key={resume.id}
              type="button"
              variant={active ? "default" : "outline"}
              onClick={() => router.push(`/app/resumes?id=${resume.id}`)}
              className={cn("rounded-full h-9 px-4 text-sm font-medium cursor-pointer", !active && "bg-background text-muted-foreground hover:text-foreground")}
            >
              {resume.isPrimary ? "Main resume" : resume.title}
            </Button>
          );
        })}
        <Button type="button" variant="outline" size="icon" aria-label="Add resume version" onClick={addVersion} disabled={pending} className="rounded-full cursor-pointer">
          <Plus className="size-4" />
        </Button>
      </div>

      {selected && (
        <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <div className="flex flex-col gap-6">
            <Card className="bg-card">
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
                <MatchRing
                  value={selected.score ?? 0}
                  label="Resume score"
                  size={88}
                  stroke={8}
                  className={selected.score != null && selected.score >= 75 ? "stroke-mint" : "stroke-chart-4"}
                />
                <div className="flex-1 space-y-2">
                  <h2 className="text-lg font-semibold">
                    Resume score{selected.grade ? ` · Grade ${selected.grade}` : ""}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {selected.feedback?.summary || selected.feedback?.improvements[0] || "Score this resume to see section health and feedback."}
                  </p>
                  {desiredTitle && selected.score != null && (
                    <p className="text-sm text-muted-foreground">
                      Target role {desiredTitle}
                      {selected.tailoredForTitle ? ` · tailored for ${selected.tailoredForTitle}` : ""}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button type="button" onClick={score} disabled={pending} className="rounded-full cursor-pointer">
                      Score resume
                    </Button>
                    <Button type="button" variant="outline" onClick={exportPdf} disabled={pending} className="rounded-full cursor-pointer">
                      <Download className="size-4" />
                      Export PDF
                    </Button>
                    {!selected.isPrimary && (
                      <Button type="button" variant="outline" onClick={makePrimary} disabled={pending} className="rounded-full cursor-pointer">
                        Make primary
                      </Button>
                    )}
                    {selected.hasFile && (
                      <Button type="button" variant="outline" onClick={openFile} disabled={pending} className="rounded-full cursor-pointer">
                        Open file
                      </Button>
                    )}
                    <Button type="button" variant="ghost" onClick={remove} disabled={pending} className="rounded-full cursor-pointer">
                      Delete
                    </Button>
                  </div>
                  {selected.extractionError && <p className="text-sm text-destructive">{selected.extractionError}</p>}
                </div>
              </CardContent>
            </Card>

            <div className="grid w-full grid-cols-2 gap-3 md:grid-cols-4">
              {sections.map((section) => (
                <div key={section.id} className="flex flex-col items-center gap-2 rounded-lg border border-border bg-background p-4 text-center">
                  <MatchRing
                    value={healthValue(section.health)}
                    label={section.label}
                    className={section.health === "good" ? "stroke-mint" : section.health === "needs_work" ? "stroke-chart-4" : "stroke-muted-foreground"}
                  />
                  <div>
                    <p className="text-sm font-medium text-foreground">{section.label}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">{healthLabel(section.health).label}</p>
                  </div>
                </div>
              ))}
            </div>

            <Card>
              <CardContent className="flex flex-col gap-4 p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold">Sections</h2>
                  <Button type="button" onClick={save} disabled={pending} className="rounded-full cursor-pointer">
                    Save
                  </Button>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="resume-title">Version name</Label>
                  <Input id="resume-title" value={draftTitle} onChange={(event) => setDraftTitle(event.target.value)} />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="resume-summary">Summary</Label>
                    <Badge className={healthLabel(selected.feedback?.sections.summary).className}>{healthLabel(selected.feedback?.sections.summary).label}</Badge>
                  </div>
                  <Textarea
                    id="resume-summary"
                    rows={4}
                    value={draft.summary ?? ""}
                    onChange={(event) => setDraft((current) => ({ ...current, summary: event.target.value }))}
                  />
                </div>
                <ExperienceEditor content={draft} onChange={setDraft} health={selected.feedback?.sections.experience} />
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="resume-skills">Skills</Label>
                    <Badge className={healthLabel(selected.feedback?.sections.skills).className}>{healthLabel(selected.feedback?.sections.skills).label}</Badge>
                  </div>
                  <ListField
                    key={selected.id}
                    id="resume-skills"
                    items={draft.skills ?? []}
                    separator=", "
                    onItems={(skills) => setDraft((current) => ({ ...current, skills }))}
                    placeholder="Forklift, WMS, Inventory"
                  />
                </div>
                <EducationEditor content={draft} onChange={setDraft} health={selected.feedback?.sections.education} />
              </CardContent>
            </Card>

            <ResumeUploadCompact />
          </div>

          <Card className="h-fit">
            <CardContent className="flex flex-col gap-4 p-5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Preview · {draftTitle || selected.title}</span>
              </div>
              <div>
                <h2 className="text-xl font-semibold">{fullName ?? "Your resume"}</h2>
                <p className="text-sm text-muted-foreground">
                  {[desiredTitle, location].filter(Boolean).join(" · ") || selected.title}
                </p>
              </div>
              {draft.summary && (
                <section>
                  <h3 className="text-xs tracking-wide text-muted-foreground uppercase">Summary</h3>
                  <p className="mt-1 text-sm">{draft.summary}</p>
                </section>
              )}
              {(draft.experience ?? []).length > 0 && (
                <section>
                  <h3 className="text-xs tracking-wide text-muted-foreground uppercase">Experience</h3>
                  <ul className="mt-2 flex flex-col gap-3">
                    {draft.experience?.map((job, index) => (
                      <li key={`${job.title}-${index}`}>
                        <p className="font-medium">
                          {job.title}
                          {job.company ? ` · ${job.company}` : ""}
                        </p>
                        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                          {job.bullets.map((bullet, i) => (
                            <li key={i}>{bullet}</li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {(draft.skills ?? []).length > 0 && (
                <section>
                  <h3 className="text-xs tracking-wide text-muted-foreground uppercase">Skills</h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {draft.skills?.map((skill) => (
                      <Badge key={skill} variant="secondary" className="font-normal">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </section>
              )}
              {(draft.education ?? []).length > 0 && (
                <section>
                  <h3 className="text-xs tracking-wide text-muted-foreground uppercase">Education</h3>
                  <ul className="mt-2 flex flex-col gap-1 text-sm">
                    {draft.education?.map((school, index) => (
                      <li key={index}>{[school.degree, school.school, school.year].filter(Boolean).join(" · ")}</li>
                    ))}
                  </ul>
                </section>
              )}
              {!draft.summary && !(draft.experience ?? []).length && selected.resumeText && (
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">{selected.resumeText.slice(0, 1200)}</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function Header() {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-3xl font-semibold md:text-4xl">Resume</h1>
      <p className="text-muted-foreground">Score, versions, and the builder.</p>
    </div>
  );
}

function ExperienceEditor({
  content,
  onChange,
  health,
}: {
  content: ResumeContent;
  onChange: (next: ResumeContent) => void;
  health: string | undefined;
}) {
  const jobs = content.experience ?? [];
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label>Experience</Label>
        <Badge className={healthLabel(health).className}>{healthLabel(health).label}</Badge>
      </div>
      {jobs.map((job, index) => (
        <div key={index} className="grid gap-2 rounded-xl border p-3">
          <Input
            value={job.title}
            aria-label={`Job title ${index + 1}`}
            onChange={(event) => {
              const experience = jobs.map((item, i) => (i === index ? { ...item, title: event.target.value } : item));
              onChange({ ...content, experience });
            }}
          />
          <Input
            value={job.company ?? ""}
            aria-label={`Company ${index + 1}`}
            placeholder="Company"
            onChange={(event) => {
              const experience = jobs.map((item, i) => (i === index ? { ...item, company: event.target.value } : item));
              onChange({ ...content, experience });
            }}
          />
          <ListField
            ariaLabel={`Bullets ${index + 1}`}
            items={job.bullets}
            separator="\n"
            multiline
            placeholder="One bullet per line"
            onItems={(bullets) => {
              const experience = jobs.map((item, i) => (i === index ? { ...item, bullets } : item));
              onChange({ ...content, experience });
            }}
          />
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="rounded-full cursor-pointer"
        onClick={() => onChange({ ...content, experience: [...jobs, { title: "New role", bullets: [] }] })}
      >
        Add experience
      </Button>
    </div>
  );
}

function EducationEditor({
  content,
  onChange,
  health,
}: {
  content: ResumeContent;
  onChange: (next: ResumeContent) => void;
  health: string | undefined;
}) {
  const schools = content.education ?? [];
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label>Education</Label>
        <Badge className={healthLabel(health).className}>{healthLabel(health).label}</Badge>
      </div>
      {schools.map((school, index) => (
        <div key={index} className="grid gap-2 rounded-xl border p-3 sm:grid-cols-2">
          <Input
            value={school.school}
            aria-label={`School ${index + 1}`}
            onChange={(event) => {
              const education = schools.map((item, i) => (i === index ? { ...item, school: event.target.value } : item));
              onChange({ ...content, education });
            }}
          />
          <Input
            value={school.degree ?? ""}
            aria-label={`Degree ${index + 1}`}
            placeholder="Degree"
            onChange={(event) => {
              const education = schools.map((item, i) => (i === index ? { ...item, degree: event.target.value } : item));
              onChange({ ...content, education });
            }}
          />
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="rounded-full cursor-pointer"
        onClick={() => onChange({ ...content, education: [...schools, { school: "School" }] })}
      >
        Add education
      </Button>
    </div>
  );
}

/** Edits a list as free text so spaces, commas and new lines survive while typing. */
function ListField({
  id,
  ariaLabel,
  items,
  separator,
  multiline,
  placeholder,
  onItems,
}: {
  id?: string;
  ariaLabel?: string;
  items: string[];
  separator: string;
  multiline?: boolean;
  placeholder?: string;
  onItems: (items: string[]) => void;
}) {
  const joined = items.join(separator);
  const [text, setText] = useState(joined);
  const split = (value: string) =>
    value
      .split(separator.trim() || separator)
      .map((item) => item.trim())
      .filter(Boolean);
  const [synced, setSynced] = useState(joined);
  if (synced !== joined) {
    setSynced(joined);
    if (split(text).join(separator) !== joined) setText(joined);
  }
  const change = (value: string) => {
    setText(value);
    onItems(split(value));
  };
  return multiline ? (
    <Textarea id={id} rows={3} aria-label={ariaLabel} placeholder={placeholder} value={text} onChange={(event) => change(event.target.value)} />
  ) : (
    <Input id={id} aria-label={ariaLabel} placeholder={placeholder} value={text} onChange={(event) => change(event.target.value)} />
  );
}
