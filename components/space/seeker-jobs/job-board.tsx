"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, CheckCircle2, RefreshCw, Search, Sparkles, X } from "lucide-react";
import {
  applyToMatch,
  favoriteMatch,
  hideMatch,
  refreshMyMatches,
  saveOutsideJob,
  searchOutsideJobs,
} from "@/lib/actions/jobs";
import { createResume } from "@/lib/actions/resumes";
import type { JobMatch } from "@/lib/ai/types";
import type { OutsideJob } from "@/lib/jobs/types";
import type { JobBoardMatch } from "@/lib/seeker/jobs-data";
import type { ResumeContent } from "@/lib/resume/content";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { EMPTY_JOB_FILTERS, JobFilters, type JobFilterState } from "@/components/space/seeker-jobs/job-filters";
import { MatchRing } from "@/components/space/seeker-jobs/match-ring";
import { QualificationBadge } from "@/components/space/seeker-jobs/qualification-badge";
import EmptyState from "@/components/space/empty-state-05/empty-state";

type Pill = "all" | "qualified" | "remote" | "saved";

const PILLS: { id: Pill; label: string }[] = [
  { id: "all", label: "All matches" },
  { id: "qualified", label: "Qualified" },
  { id: "remote", label: "Remote" },
  { id: "saved", label: "Saved" },
];

function salaryLabel(min: number | null, max: number | null): string | null {
  if (min == null && max == null) return null;
  const fmt = (value: number) => (value >= 1000 ? `$${Math.round(value / 1000)}k` : `$${value}`);
  if (min != null && max != null) return `${fmt(min)}–${fmt(max)}`;
  return fmt((min ?? max)!);
}

function isRemote(location: string | null, jobType: string | null): boolean {
  return `${location ?? ""} ${jobType ?? ""}`.toLowerCase().includes("remote");
}

function ringTone(tag: string | null): string {
  if (tag === "Qualified") return "stroke-mint";
  if (tag === "Borderline") return "stroke-chart-3";
  return "stroke-muted-foreground";
}

function locationLine(role: JobBoardMatch): string {
  return [role.company, role.location, role.jobType].filter(Boolean).join(" · ");
}

export function JobBoard({
  matches,
  lastUpdatedAt,
  primaryResume,
}: {
  matches: JobBoardMatch[];
  lastUpdatedAt: string | null;
  primaryResume: { id: string; content: ResumeContent } | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [pill, setPill] = useState<Pill>("all");
  const [filters, setFilters] = useState<JobFilterState>(EMPTY_JOB_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<JobBoardMatch | null>(null);
  const [applyRole, setApplyRole] = useState<JobBoardMatch | null>(null);
  const [note, setNote] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [outsideQuery, setOutsideQuery] = useState("");
  const [outsideLocation, setOutsideLocation] = useState("");
  const [outsideResults, setOutsideResults] = useState<Array<{ job: OutsideJob; match: JobMatch }> | null>(null);

  const visibleBase = useMemo(() => matches.filter((match) => filters.showHidden || !match.hidden), [matches, filters.showHidden]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visibleBase.filter((match) => {
      if (pill === "qualified" && match.qualificationTag !== "Qualified") return false;
      if (pill === "remote" && !isRemote(match.location, match.jobType)) return false;
      if (pill === "saved" && !match.favorited) return false;
      if ((match.matchPercentage ?? 0) < filters.minMatch) return false;
      if (filters.qualifications.length && !filters.qualifications.includes(match.qualificationTag ?? "")) return false;
      if (filters.sources.length) {
        const source = match.source === "agosto" ? "agosto" : "external";
        if (!filters.sources.includes(source)) return false;
      }
      if (filters.savedOnly && !match.favorited) return false;
      if (filters.remoteOnly && !isRemote(match.location, match.jobType)) return false;
      if (!q) return true;
      return [match.title, match.company, match.location, match.jobType, ...match.mustHaveHits]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
  }, [visibleBase, query, pill, filters]);

  const selected = filtered.find((match) => match.id === selectedId) ?? filtered[0] ?? null;

  const qualificationCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const match of visibleBase) {
      if (!match.qualificationTag) continue;
      counts[match.qualificationTag] = (counts[match.qualificationTag] ?? 0) + 1;
    }
    return counts;
  }, [visibleBase]);

  const sourceCounts = useMemo(() => {
    const counts = { agosto: 0, external: 0 };
    for (const match of visibleBase) {
      if (match.source === "agosto") counts.agosto += 1;
      else counts.external += 1;
    }
    return counts;
  }, [visibleBase]);

  const pillCounts = {
    all: visibleBase.length,
    qualified: visibleBase.filter((match) => match.qualificationTag === "Qualified").length,
    remote: visibleBase.filter((match) => isRemote(match.location, match.jobType)).length,
    saved: visibleBase.filter((match) => match.favorited).length,
  };

  const run = (work: () => Promise<void>) => {
    startTransition(async () => {
      await work();
      router.refresh();
    });
  };

  const refresh = () =>
    run(async () => {
      const result = await refreshMyMatches();
      if (!result.ok) toast.error(result.error);
      else toast.success(result.data.matches ? `Updated ${result.data.matches} matches.` : "Matches refreshed.");
    });

  const toggleSave = (match: JobBoardMatch) =>
    run(async () => {
      const result = await favoriteMatch(match.id, !match.favorited);
      if (!result.ok) toast.error(result.error);
    });

  const toggleHide = (match: JobBoardMatch) =>
    run(async () => {
      const result = await hideMatch(match.id, !match.hidden);
      if (!result.ok) toast.error(result.error);
      else if (!match.hidden) toast.success("Job hidden.");
    });

  const tailor = (match: JobBoardMatch) =>
    run(async () => {
      if (!primaryResume) {
        toast.error("Add a resume first, then tailor it for this job.");
        return;
      }
      const result = await createResume({
        title: `${match.title} – tailored`.slice(0, 120),
        content: primaryResume.content,
        tailoredForJobMatchId: match.id,
        tailoredForTitle: match.title,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Tailored resume created.");
      router.push(`/app/resumes?id=${result.data.resumeId}`);
    });

  const openApply = (role: JobBoardMatch) => {
    setApplyRole(role);
    setNote("");
    setSubmitted(Boolean(role.appliedAt));
  };

  const submitApply = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!applyRole) return;
    run(async () => {
      const result = await applyToMatch(applyRole.id, note);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setSubmitted(true);
    });
  };

  const searchOutside = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await searchOutsideJobs({ title: outsideQuery, location: outsideLocation, remoteOnly: filters.remoteOnly });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setOutsideResults(result.data.results);
    });
  };

  const saveOutside = (job: OutsideJob) =>
    run(async () => {
      const result = await saveOutsideJob(job);
      if (!result.ok) toast.error(result.error);
      else toast.success("Saved to your board.");
    });

  return (
    <section id="open-positions" className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Jobs for you</h1>
            <p className="mt-1 text-muted-foreground">Matched to your resume and target role.</p>
          </div>
          <p className="num text-sm text-muted-foreground">
            {visibleBase.length} {visibleBase.length === 1 ? "match" : "matches"}
            {lastUpdatedAt ? ` · updated ${new Date(lastUpdatedAt).toLocaleDateString()}` : ""}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Title, skill or company"
            aria-label="Search open roles"
            className="h-12 rounded-full bg-background pl-11"
          />
        </div>
        <Button type="button" variant="outline" size="icon" onClick={refresh} disabled={pending} aria-label="Refresh matches" className="size-12 rounded-full">
          <RefreshCw className="size-4" />
        </Button>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
          {PILLS.map((item) => {
            const isActive = pill === item.id;
            return (
              <Button
                key={item.id}
                type="button"
                variant={isActive ? "default" : "outline"}
                onClick={() => setPill(item.id)}
                className={cn(
                  "h-11 shrink-0 rounded-full px-4 text-sm font-medium",
                  !isActive && "bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label} · {pillCounts[item.id]}
              </Button>
            );
          })}
        </div>
        <JobFilters
          filters={filters}
          resultCount={filtered.length}
          qualificationCounts={qualificationCounts}
          sourceCounts={sourceCounts}
          onChange={setFilters}
        />
      </div>

      {matches.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border p-10 text-center">
          <p className="text-lg font-medium">No matching roles found</p>
          <p className="mt-2 text-sm text-muted-foreground">Add a resume and target role, then refresh to fill this board.</p>
          <Button type="button" variant="outline" onClick={refresh} disabled={pending} className="mt-4 rounded-full">
            Refresh matches
          </Button>
        </div>
      ) : filtered.length > 0 ? (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(18rem,0.85fr)]">
          <ul className="flex flex-col gap-3">
            {filtered.map((role) => {
              const expanded = selected?.id === role.id;
              return (
                <li key={role.id}>
                  <article
                    className={cn(
                      "rounded-3xl border bg-card p-5 transition-colors",
                      selected?.id === role.id ? "border-mint/50 shadow-[0_0_0_1px_rgb(7_190_138/0.25)]" : "border-border",
                      role.hidden && "opacity-70",
                    )}
                  >
                    <button type="button" className="flex w-full items-start justify-between gap-3 text-left" onClick={() => setSelectedId(role.id)}>
                      <span className="min-w-0">
                        <span className="block font-heading text-lg font-semibold">{role.title}</span>
                        <span className="mt-1 block text-sm text-muted-foreground">{locationLine(role)}</span>
                        {salaryLabel(role.salaryMin, role.salaryMax) && (
                          <span className="num mt-1 block text-sm">{salaryLabel(role.salaryMin, role.salaryMax)} / yr</span>
                        )}
                      </span>
                      <span className="flex shrink-0 flex-col items-center gap-1">
                        {role.matchPercentage != null && (
                          <MatchRing value={role.matchPercentage} label={`${role.matchPercentage}% match`} size={56} className={ringTone(role.qualificationTag)} />
                        )}
                        <QualificationBadge tag={role.qualificationTag} compact />
                      </span>
                    </button>

                    {(expanded || role.isTransferable) && (
                      <div className="mt-4 flex flex-col gap-3">
                        {role.isTransferable && role.transferableRationale && (
                          <p className="text-sm text-muted-foreground">Transferable: {role.transferableRationale}</p>
                        )}
                        {expanded && (role.mustHaveHits.length > 0 || role.missingKeywords.length > 0) && (
                          <div>
                            <p className="num mb-2 text-[11px] tracking-widest text-muted-foreground uppercase">Why you match</p>
                            <div className="flex flex-wrap gap-1.5">
                              {role.mustHaveHits.map((hit) => (
                                <span key={hit} className="rounded-full bg-mint/15 px-2.5 py-1 text-xs font-medium text-[#04855f]">
                                  {hit}
                                </span>
                              ))}
                              {role.missingKeywords.map((gap) => (
                                <span key={gap} className="rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive">
                                  Gap: {gap}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        {expanded && (
                          <div className="flex items-center gap-2">
                            <Button type="button" onClick={() => openApply(role)} disabled={pending} className="h-11 flex-1 rounded-full">
                              <Sparkles className="size-4" />
                              {role.appliedAt ? "Applied" : "Tailor resume & apply"}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              aria-label={role.favorited ? "Unsave job" : "Save job"}
                              onClick={() => toggleSave(role)}
                              className="size-11 rounded-full"
                            >
                              <Bookmark className={cn("size-4", role.favorited && "fill-current")} />
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              aria-label={role.hidden ? "Unhide job" : "Hide job"}
                              onClick={() => toggleHide(role)}
                              className="size-11 rounded-full"
                            >
                              <X className="size-4" />
                            </Button>
                          </div>
                        )}
                        {expanded && (
                          <div className="flex flex-wrap gap-2">
                            <Button type="button" variant="ghost" onClick={() => setDetail(role)} className="h-11 rounded-full px-3">
                              View details
                            </Button>
                            <Button type="button" variant="ghost" onClick={() => tailor(role)} disabled={pending} className="h-11 rounded-full px-3">
                              Tailor resume
                            </Button>
                            <Button type="button" variant="ghost" onClick={() => router.push(`/app/cover-letters?job=match:${role.id}`)} className="h-11 rounded-full px-3">
                              Cover letter
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                </li>
              );
            })}
          </ul>

          {selected && (
            <aside className="hidden flex-col gap-4 lg:flex">
              <section className="rounded-3xl border border-border bg-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="num text-[11px] tracking-widest text-muted-foreground uppercase">Selected match</p>
                  {selected.postedAt && (
                    <p className="num text-[11px] tracking-widest text-muted-foreground uppercase">
                      Posted {new Date(selected.postedAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
                <div className="mt-4 flex items-center gap-3">
                  {selected.matchPercentage != null && (
                    <MatchRing value={selected.matchPercentage} label={`${selected.matchPercentage}% match`} size={64} className={ringTone(selected.qualificationTag)} />
                  )}
                  <div>
                    <h2 className="font-heading text-xl font-semibold">{selected.title}</h2>
                    <p className="text-sm text-muted-foreground">{locationLine(selected)}</p>
                  </div>
                </div>
                <dl className="mt-5 grid grid-cols-3 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Pay</dt>
                    <dd className="num font-medium">{salaryLabel(selected.salaryMin, selected.salaryMax) ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Type</dt>
                    <dd className="font-medium">{selected.jobType ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Location</dt>
                    <dd className="font-medium">{selected.location ?? "—"}</dd>
                  </div>
                </dl>
                <div className="mt-5">
                  <p className="num mb-2 text-[11px] tracking-widest text-muted-foreground uppercase">Skills check</p>
                  <ul className="flex flex-col gap-2 text-sm">
                    {selected.whyQualified.length > 0
                      ? selected.whyQualified.map((item) => (
                          <li key={item} className="flex gap-2">
                            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-mint-ink" />
                            {item}
                          </li>
                        ))
                      : selected.mustHaveHits.map((item) => (
                          <li key={item} className="flex gap-2">
                            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-mint-ink" />
                            {item}
                          </li>
                        ))}
                    {(selected.whyNotQualified.length ? selected.whyNotQualified : selected.missingKeywords).map((item) => (
                      <li key={item} className="flex gap-2 text-destructive">
                        <X className="mt-0.5 size-4 shrink-0" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
              <section className="rounded-3xl border border-border bg-muted/50 p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="num text-[11px] tracking-widest text-muted-foreground uppercase">Tailor for this job</p>
                </div>
                <h2 className="mt-2 font-heading text-xl font-semibold">
                  {selected.matchPercentage != null ? `Lift your match from ${selected.matchPercentage}%` : "Tailor this resume"}
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Add the missing keywords and draft a cover letter for this role.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button type="button" onClick={() => tailor(selected)} disabled={pending} className="rounded-full">
                    Tailor resume
                  </Button>
                  <Button type="button" variant="outline" onClick={() => router.push(`/app/cover-letters?job=match:${selected.id}`)} className="rounded-full">
                    Write cover letter
                  </Button>
                </div>
              </section>
            </aside>
          )}
        </div>
      ) : (
        <EmptyState
          initialQuery={query}
          placeholder="Title, skill or company"
          titleTemplate={(value) => `No matches for "${value || "these filters"}"`}
          description="Try a different keyword, remove filters, or check for typos in your search term."
          primaryAction={{
            label: "Browse all",
            onClick: () => {
              setQuery("");
              setPill("all");
              setFilters(EMPTY_JOB_FILTERS);
            },
          }}
          secondaryAction={{
            label: "Reset search",
            onClick: () => {
              setQuery("");
              setPill("all");
              setFilters(EMPTY_JOB_FILTERS);
            },
          }}
        />
      )}

      <section className="rounded-3xl border border-border bg-card p-5">
        <h2 className="text-lg font-semibold">Search outside listings</h2>
        <p className="mt-1 text-sm text-muted-foreground">Outside job search stays empty until a listings provider is connected.</p>
        <form onSubmit={searchOutside} className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <Input value={outsideQuery} onChange={(event) => setOutsideQuery(event.target.value)} placeholder="Job title" aria-label="Outside job title" className="h-11 rounded-full" />
          <Input value={outsideLocation} onChange={(event) => setOutsideLocation(event.target.value)} placeholder="Location" aria-label="Outside job location" className="h-11 rounded-full" />
          <Button type="submit" disabled={pending} className="h-11 rounded-full">
            Search
          </Button>
        </form>
        {outsideResults && outsideResults.length === 0 && (
          <div className="mt-4">
            <EmptyState
              initialQuery={outsideQuery}
              placeholder="Job title"
              titleTemplate={(value) => `No matches for "${value || "this search"}"`}
              description="Outside listings are not available yet. Your Agosto matches stay on the board above."
              primaryAction={{ label: "Browse all", onClick: () => setOutsideResults(null) }}
              secondaryAction={{ label: "Reset search", onClick: () => setOutsideResults(null) }}
            />
          </div>
        )}
        {outsideResults && outsideResults.length > 0 && (
          <ul className="mt-4 flex flex-col gap-3">
            {outsideResults.map(({ job, match }) => (
              <li key={job.externalId} className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3">
                <div>
                  <p className="font-medium">{job.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {job.company}
                    {job.location ? ` · ${job.location}` : ""} · {match.matchPercentage}%
                  </p>
                </div>
                <Button type="button" variant="outline" onClick={() => saveOutside(job)} className="rounded-full">
                  Save
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Dialog open={Boolean(detail)} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto p-6 sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{detail?.title}</DialogTitle>
            <DialogDescription>{detail?.description || `${detail?.company}${detail?.location ? ` · ${detail.location}` : ""}`}</DialogDescription>
          </DialogHeader>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            {[
              ["Company", detail?.company],
              ["Location", detail?.location],
              ["Job type", detail?.jobType],
              ["Compensation", detail ? salaryLabel(detail.salaryMin, detail.salaryMax) : null],
              ["Match", detail?.matchPercentage != null ? `${detail.matchPercentage}%` : null],
              ["Qualification", detail?.qualificationTag],
            ].map(([label, value]) => (
              <div key={label} className="space-y-1">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-medium text-foreground">{value || "—"}</dd>
              </div>
            ))}
          </dl>
          {[
            { heading: "Why you match", items: detail?.whyQualified.length ? detail.whyQualified : detail?.mustHaveHits },
            { heading: "Gaps", items: detail?.whyNotQualified.length ? detail.whyNotQualified : detail?.missingKeywords },
          ].map(({ heading, items }) => (
            <div key={heading} className="space-y-2 border-t border-border pt-4">
              <h4 className="text-base font-medium text-foreground">{heading}</h4>
              {items && items.length > 0 ? (
                <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
                  {items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Nothing listed yet.</p>
              )}
            </div>
          ))}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDetail(null)} className="rounded-full">
              Close
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (detail) openApply(detail);
                setDetail(null);
              }}
              className="rounded-full"
            >
              Apply
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(applyRole)}
        onOpenChange={(open) => {
          if (!open) setApplyRole(null);
        }}
      >
        <DialogContent className={cn("max-h-[90vh] overflow-y-auto", submitted ? "sm:max-w-lg" : "p-0 sm:max-w-lg md:max-w-4xl")}>
          {submitted ? (
            <div className="flex flex-col items-center gap-4 py-6 text-center">
              <div className="flex size-12 items-center justify-center rounded-full bg-muted text-foreground">
                <CheckCircle2 className="size-6" />
              </div>
              <DialogHeader className="items-center text-center">
                <DialogTitle>Application received</DialogTitle>
                <DialogDescription>
                  {applyRole?.title} is on your tracker. {applyRole?.source === "agosto" ? "Agosto will update the stage as the employer reviews." : "You can move this outside application yourself."}
                </DialogDescription>
              </DialogHeader>
              <Button type="button" onClick={() => setApplyRole(null)} className="mt-2 rounded-full">
                Done
              </Button>
            </div>
          ) : (
            <div className="grid md:grid-cols-2">
              <div className="hidden items-center justify-center bg-muted p-6 md:flex">
                <img
                  src="https://images.shadcnspace.com/assets/pages/careers/hiring-img.webp"
                  alt=""
                  width={1512}
                  height={1040}
                  className="h-auto w-full"
                />
              </div>
              <div className="flex flex-col gap-4 p-6">
                <DialogHeader>
                  <DialogTitle>Apply for {applyRole?.title}</DialogTitle>
                  <DialogDescription>
                    {applyRole?.company} • {applyRole?.location ?? "Location TBD"} • {salaryLabel(applyRole?.salaryMin ?? null, applyRole?.salaryMax ?? null) ?? "Pay TBD"}
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={submitApply} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="applicant-note">Note for this application</Label>
                    <Textarea
                      id="applicant-note"
                      rows={4}
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      placeholder="Optional note for Bria or your own tracker."
                    />
                  </div>
                  <DialogFooter className="m-0 border-0 bg-transparent p-0">
                    <Button type="button" variant="outline" onClick={() => setApplyRole(null)} className="rounded-full">
                      Cancel
                    </Button>
                    <Button type="submit" disabled={pending} className="rounded-full">
                      Submit Application
                    </Button>
                  </DialogFooter>
                </form>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
