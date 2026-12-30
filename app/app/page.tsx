import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileText, MessageCircle, Mic, PenLine, Search, Users, type LucideIcon } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { loadSeekerHome } from "@/lib/seeker/home-data";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { SearchPlanChecklist } from "@/components/space/seeker-home/checklist";
import { TargetRoleForm } from "@/components/space/seeker-home/target-form";
import { MatchRing } from "@/components/space/seeker-jobs/match-ring";
import { QualificationBadge } from "@/components/space/seeker-jobs/qualification-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDateTime } from "@/lib/format";
import { PRACTICE_TOOLS } from "@/lib/seeker/tools";

export const metadata: Metadata = { title: "Home" };

const STAGE_LABELS = ["Target", "Resume", "Apply", "Interview", "Offer"];

const STAGE_CTA: Record<number, { href: string; label: string }> = {
  1: { href: "/app/settings", label: "Set your target" },
  2: { href: "/app/resumes", label: "Upload your resume" },
  3: { href: "/app/jobs", label: "Continue applying" },
  4: { href: "/app/practice", label: "Practice now" },
  5: { href: "/app/chat", label: "Chat with Bria" },
};

export default async function SeekerHomePage() {
  const user = await requireRole(["seeker"]);
  const home = await loadSeekerHome(user.fullName);
  const cta = STAGE_CTA[home.stageIndex] ?? STAGE_CTA[3];
  const tools = [
    { href: "/app/cover-letters", title: "Cover letter", body: "Tailored to a job", icon: PenLine },
    { href: "/app/networking", title: "Networking messages", body: "Recruiter outreach", icon: Users },
    { href: "/app/practice", title: "Mock interview", body: "Scored feedback", icon: Mic },
    { href: "/app/resumes", title: "Resume", body: "Score and versions", icon: FileText },
    ...PRACTICE_TOOLS.filter((tool) => !["/app/practice", "/app/cover-letters", "/app/networking"].includes(tool.href)).map((tool) => ({
      href: tool.href,
      title: tool.label,
      body: tool.body,
      icon: tool.icon,
    })),
    { href: "/app/chat", title: "Chat with Bria", body: "Ask about your search", icon: MessageCircle },
  ];

  return (
    <div className="flex flex-col gap-5 lg:gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">
            {home.greeting}
            {home.firstName ? `, ${home.firstName}` : ""}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Your search plan</h1>
        </div>
        <form action="/app/jobs" role="search" className="relative hidden w-full max-w-sm lg:block lg:pr-14">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" type="search" placeholder="Search jobs, skills or companies" aria-label="Search jobs, skills or companies" className="h-11 rounded-full bg-background pl-10" />
        </form>
      </div>

      {home.planError && (
        <p className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {home.planError}
        </p>
      )}

      <section className="rounded-3xl bg-ink p-5 text-white md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="num text-xs tracking-wide text-white/70 uppercase">Target role</p>
            <p className="mt-1 font-heading text-2xl font-semibold md:text-3xl">{home.targetTitle ?? "Set your target role"}</p>
          </div>
          <span className="num rounded-full bg-white/10 px-3 py-1.5 text-xs">
            Stage <span className="text-mint">{home.stageIndex}</span> of 5
          </span>
        </div>
        <ol className="mt-4 grid grid-cols-5 gap-2">
          {STAGE_LABELS.map((label, index) => {
            const reached = index < home.stageIndex;
            const current = index === home.stageIndex - 1;
            return (
              <li key={label} className="flex flex-col gap-2">
                <span className={`h-1.5 rounded-full ${reached ? "bg-mint" : "bg-white/20"}`} />
                <span className={`text-[11px] ${current ? "font-medium text-white" : "text-white/70"}`}>{label}</span>
              </li>
            );
          })}
        </ol>
        <div className="mt-4 flex flex-col gap-3 border-t border-white/10 pt-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-white/80">
            Goal this week: <span className="font-medium text-white">{home.weeklyGoal} applications</span>
            <span className="text-white/60"> · {home.weeklyApplied} done</span>
          </p>
          <Button
            nativeButton={false}
            render={<Link href={cta.href} />}
            className="h-11 rounded-full bg-white px-5 text-ink hover:bg-white/90"
          >
            {cta.label}
            <ArrowRight className="size-4" />
          </Button>
        </div>
      </section>

      <div className="grid grid-cols-4 gap-2 md:gap-3">
        <Stat label="Applied" value={home.applied} />
        <Stat label="Reviewing" value={home.reviewing} />
        <Stat label="Interviews" value={home.interviews} highlight={home.interviews > 0} />
        <Stat label="Resume score" value={home.resumeScore ?? "—"} />
      </div>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[1.15fr_0.85fr] lg:items-start lg:gap-4">
        <div className="contents lg:flex lg:flex-col lg:gap-4">
          <div className="order-1 lg:order-none">
            <SearchPlanChecklist items={home.checklist} />
          </div>
          <section className="order-3 lg:order-none">
            <h2 className="mb-3 text-xl font-semibold">AI tools</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {tools.map((tool) => (
                <Tool key={tool.href} href={tool.href} title={tool.title} body={tool.body} icon={tool.icon} />
              ))}
            </div>
          </section>
        </div>
        <div className="order-2 flex flex-col gap-6 lg:order-none">
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Top matches today</h2>
              <Link href="/app/jobs" className="min-h-11 text-sm font-medium text-mint-ink hover:underline">
                All jobs
              </Link>
            </div>
            {home.matches.length === 0 ? (
              <EmptyState compact title="No matches yet" description="Add a resume and a target role to fill this list." action={{ label: "Open resume", href: "/app/resumes" }} />
            ) : (
              <ul className="flex flex-col gap-3">
                {home.matches.map((match) => (
                  <li key={match.id}>
                    <Link
                      href="/app/jobs"
                      className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 hover:bg-muted"
                    >
                      <span className="min-w-0">
                        <span className="block font-medium">{match.title}</span>
                        <span className="block text-sm text-muted-foreground">
                          {match.company}
                          {match.location ? ` · ${match.location}` : ""}
                        </span>
                        {match.qualificationTag && (
                          <span className="mt-2 inline-block">
                            <QualificationBadge tag={match.qualificationTag} compact />
                          </span>
                        )}
                      </span>
                      {match.matchPercentage != null ? (
                        <MatchRing
                          value={match.matchPercentage}
                          label={`${match.matchPercentage}% match`}
                          size={52}
                          className={match.qualificationTag === "Qualified" ? "stroke-mint" : "stroke-chart-3"}
                        />
                      ) : (
                        <span className="num text-sm text-muted-foreground">—</span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-3xl border border-border bg-card p-5">
            <div className="flex items-start justify-between gap-3">
              <p className="num text-[11px] tracking-widest text-muted-foreground uppercase">Upcoming</p>
              {home.nextInterview && (
                <p className="num text-xs text-muted-foreground">{formatDateTime(home.nextInterview.scheduledAt)}</p>
              )}
            </div>
            {home.nextInterview ? (
              <>
                <h2 className="mt-2 text-xl font-semibold">Interview · {home.nextInterview.jobTitle}</h2>
                <p className="text-sm text-muted-foreground">{home.nextInterview.company}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button nativeButton={false} render={<Link href={`/app/practice?job=app:${home.nextInterview.applicationId}`} />} className="rounded-full">
                    Practice now
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm text-muted-foreground">No interview scheduled. Practice anyway so you are ready.</p>
                <Button nativeButton={false} render={<Link href="/app/practice" />} className="mt-4 rounded-full">
                  Practice now
                </Button>
              </>
            )}
          </section>
        </div>
      </div>

      <TargetRoleForm initial={home.targetTitle} />
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: number | string; highlight?: boolean }) {
  return (
    <div className="rounded-2xl border border-border bg-card px-2 py-3 text-center md:px-4 md:py-3">
      <p className={`num text-xl font-semibold md:text-2xl ${highlight ? "text-mint-ink" : ""}`}>{value}</p>
      <p className="mt-1 text-[11px] text-muted-foreground md:text-xs">{label}</p>
    </div>
  );
}

function Tool({
  href,
  title,
  body,
  icon: Icon,
}: {
  href: string;
  title: string;
  body: string;
  icon: LucideIcon;
}) {
  return (
    <Link href={href} className="flex min-h-11 items-start gap-3 rounded-3xl border border-border bg-card p-4 hover:bg-muted">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-mint/10 text-mint-ink">
        <Icon className="size-5" strokeWidth={1.75} />
      </span>
      <span>
        <span className="block font-medium">{title}</span>
        <span className="block text-sm text-muted-foreground">{body}</span>
      </span>
    </Link>
  );
}
