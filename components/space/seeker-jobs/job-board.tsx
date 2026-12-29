"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowUpRight, Bookmark, CheckCircle2, Clock, MapPin, RefreshCw, Search, X } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  if (tag === "Borderline") return "stroke-chart-4";
  return "stroke-muted-foreground";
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

  const submitApply = (event: React.FormEvent<HTMLFormElement>) => {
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

  const searchOutside = (event: React.FormEvent<HTMLFormElement>) => {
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
    <section id="open-positions" className="py-2">
      <div className="flex flex-col gap-10">
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          whileInView={{ y: 0, opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, ease: [0.21, 0.47, 0.32, 0.98] }}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-6"
        >
          <div className="space-y-3 max-w-2xl">
            <Badge variant="outline" className="px-3 py-1 h-auto text-sm font-normal">
              Open Positions
            </Badge>
            <h1 className="text-3xl md:text-4xl font-medium text-foreground tracking-tight">Jobs for you</h1>
            <p className="text-base md:text-lg text-muted-foreground">Matched to your resume and target role.</p>
            <p className="text-sm text-muted-foreground">
              {visibleBase.length} {visibleBase.length === 1 ? "match" : "matches"}
              {lastUpdatedAt ? ` · updated ${new Date(lastUpdatedAt).toLocaleDateString()}` : ""}
            </p>
          </div>

          <div className="flex w-full flex-col gap-3 lg:w-auto lg:items-end">
            <div className="relative w-full lg:w-72">
              <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Title, skill or company"
                aria-label="Search open roles"
                className="pl-9 h-10 bg-background"
              />
            </div>
            <Button type="button" variant="outline" onClick={refresh} disabled={pending} className="h-10 cursor-pointer gap-1.5">
              <RefreshCw className="size-4" />
              Refresh matches
            </Button>
          </div>
        </motion.div>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {PILLS.map((item) => {
              const isActive = pill === item.id;
              return (
                <Button
                  key={item.id}
                  type="button"
                  variant={isActive ? "default" : "outline"}
                  onClick={() => setPill(item.id)}
                  className={cn(
                    "rounded-full h-9 px-4 text-sm font-medium cursor-pointer",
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
          <Card className="border border-border bg-muted/40 py-12">
            <CardContent className="flex flex-col items-center justify-center text-center gap-3">
              <p className="text-lg font-medium text-foreground">No matching roles found</p>
              <p className="text-sm text-muted-foreground max-w-md">Add a resume and target role, then refresh to fill this board.</p>
              <Button type="button" variant="outline" onClick={refresh} disabled={pending} className="mt-2 cursor-pointer">
                Refresh matches
              </Button>
            </CardContent>
          </Card>
        ) : filtered.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((role, index) => (
              <motion.div
                key={role.id}
                initial={{ y: 16, opacity: 0 }}
                whileInView={{ y: 0, opacity: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.04, ease: [0.21, 0.47, 0.32, 0.98] }}
              >
                <Card className={cn("bg-card hover:border-foreground/30 transition-colors py-0 h-full", role.hidden && "opacity-70")}>
                  <CardContent className="p-6 flex flex-1 flex-col justify-between gap-6">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <Badge variant="secondary" className="font-normal">
                            {role.source === "agosto" ? "Agosto" : "Outside listing"}
                          </Badge>
                          {role.location && (
                            <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                              <MapPin className="size-3.5" />
                              {role.location}
                            </span>
                          )}
                          {role.jobType && (
                            <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                              <Clock className="size-3.5" />
                              {role.jobType}
                            </span>
                          )}
                          {salaryLabel(role.salaryMin, role.salaryMax) && (
                            <span className="text-xs font-medium text-foreground">{salaryLabel(role.salaryMin, role.salaryMax)}</span>
                          )}
                        </div>
                        {role.matchPercentage != null && (
                          <MatchRing value={role.matchPercentage} label={`${role.matchPercentage}% match`} size={56} className={ringTone(role.qualificationTag)} />
                        )}
                      </div>
                      <h2 className="text-xl font-medium text-foreground">{role.title}</h2>
                      <p className="text-sm md:text-base text-muted-foreground">{role.company}</p>
                      {role.isTransferable && role.transferableRationale && (
                        <p className="text-sm text-muted-foreground">Transferable: {role.transferableRationale}</p>
                      )}
                      <QualificationBadge tag={role.qualificationTag} />
                      {(role.mustHaveHits.length > 0 || role.missingKeywords.length > 0) && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {role.mustHaveHits.map((hit) => (
                            <Badge key={hit} variant="secondary" className="font-normal bg-mint/15 text-mint">
                              {hit}
                            </Badge>
                          ))}
                          {role.missingKeywords.map((gap) => (
                            <Badge key={gap} variant="outline" className="font-normal border-destructive/30 text-destructive">
                              Gap: {gap}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Button type="button" variant="outline" onClick={() => setDetail(role)} className="h-10 px-5 cursor-pointer w-full bg-background">
                        View Details
                      </Button>
                      <Button
                        type="button"
                        onClick={() => {
                          setApplyRole(role);
                          setNote("");
                          setSubmitted(Boolean(role.appliedAt));
                        }}
                        className="h-10 px-5 shrink-0 cursor-pointer group w-full"
                      >
                        {role.appliedAt ? "Applied" : "Apply Now"}
                        <ArrowUpRight className="size-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-200" />
                      </Button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center">
                        <Button type="button" variant="ghost" size="sm" onClick={() => tailor(role)} disabled={pending} className="cursor-pointer">
                          Tailor resume
                        </Button>
                        <Button type="button" variant="ghost" size="sm" onClick={() => router.push(`/app/cover-letters?job=match:${role.id}`)} className="cursor-pointer">
                          Cover letter
                        </Button>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={role.favorited ? "Unsave job" : "Save job"}
                          onClick={() => toggleSave(role)}
                          className="cursor-pointer"
                        >
                          <Bookmark className={cn("size-4", role.favorited && "fill-current")} />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={role.hidden ? "Unhide job" : "Hide job"}
                          onClick={() => toggleHide(role)}
                          className="cursor-pointer"
                        >
                          <X className="size-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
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

        <Card className="bg-card py-0">
          <CardContent className="p-6 flex flex-col gap-4">
            <div>
              <h2 className="text-lg font-medium">Search outside listings</h2>
              <p className="text-sm text-muted-foreground">Outside job search stays empty until a listings provider is connected.</p>
            </div>
            <form onSubmit={searchOutside} className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
              <Input value={outsideQuery} onChange={(event) => setOutsideQuery(event.target.value)} placeholder="Job title" aria-label="Outside job title" />
              <Input value={outsideLocation} onChange={(event) => setOutsideLocation(event.target.value)} placeholder="Location" aria-label="Outside job location" />
              <Button type="submit" disabled={pending} className="cursor-pointer">
                Search
              </Button>
            </form>
            {outsideResults && outsideResults.length === 0 && (
              <EmptyState
                initialQuery={outsideQuery}
                placeholder="Job title"
                titleTemplate={(value) => `No matches for "${value || "this search"}"`}
                description="Outside listings are not available yet. Your Agosto matches stay on the board above."
                primaryAction={{ label: "Browse all", onClick: () => setOutsideResults(null) }}
                secondaryAction={{ label: "Reset search", onClick: () => setOutsideResults(null) }}
              />
            )}
            {outsideResults && outsideResults.length > 0 && (
              <ul className="flex flex-col gap-3">
                {outsideResults.map(({ job, match }) => (
                  <li key={job.externalId} className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3">
                    <div>
                      <p className="font-medium">{job.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {job.company}
                        {job.location ? ` · ${job.location}` : ""} · {match.matchPercentage}%
                      </p>
                    </div>
                    <Button type="button" variant="outline" onClick={() => saveOutside(job)} className="cursor-pointer">
                      Save
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={Boolean(detail)} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto p-6">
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
            <Button type="button" variant="outline" onClick={() => setDetail(null)} className="cursor-pointer">
              Close
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (detail) {
                  setApplyRole(detail);
                  setNote("");
                  setSubmitted(Boolean(detail.appliedAt));
                }
                setDetail(null);
              }}
              className="cursor-pointer"
            >
              Apply Now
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
        <DialogContent className={cn("max-h-[90vh] overflow-y-auto", submitted ? "sm:max-w-lg" : "sm:max-w-lg md:max-w-4xl p-0")}>
          {submitted ? (
            <div className="py-6 flex flex-col items-center text-center gap-4">
              <div className="size-12 rounded-full bg-muted flex items-center justify-center text-foreground">
                <CheckCircle2 className="size-6" />
              </div>
              <DialogHeader className="items-center text-center">
                <DialogTitle>Application received</DialogTitle>
                <DialogDescription>
                  {applyRole?.title} is on your tracker. {applyRole?.source === "agosto" ? "Agosto will update the stage as the employer reviews." : "You can move this outside application yourself."}
                </DialogDescription>
              </DialogHeader>
              <Button type="button" onClick={() => setApplyRole(null)} className="mt-2 cursor-pointer">
                Done
              </Button>
            </div>
          ) : (
            <div className="grid md:grid-cols-2">
              <div className="hidden md:flex items-center justify-center bg-muted dark:bg-foreground p-6">
                <img
                  src="https://images.shadcnspace.com/assets/pages/careers/hiring-img.webp"
                  alt=""
                  width={1512}
                  height={1040}
                  className="w-full h-auto"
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
                    <Button type="button" variant="outline" onClick={() => setApplyRole(null)} className="cursor-pointer">
                      Cancel
                    </Button>
                    <Button type="submit" disabled={pending} className="cursor-pointer">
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
