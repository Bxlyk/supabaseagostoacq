import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { loadSeekerHome } from "@/lib/seeker/home-data";
import { SearchPlanChecklist } from "@/components/space/seeker-home/checklist";
import { TargetRoleForm } from "@/components/space/seeker-home/target-form";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { PRACTICE_TOOLS } from "@/lib/seeker/tools";

export const metadata: Metadata = { title: "Home" };

const STAGE_LABELS = ["Target", "Resume", "Apply", "Interview", "Offer"];

export default async function SeekerHomePage() {
  const user = await requireRole(["seeker"]);
  const home = await loadSeekerHome(user.fullName);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">
          {home.greeting}
          {home.firstName ? `, ${home.firstName}` : ""}
        </p>
        <h1 className="text-3xl font-semibold md:text-4xl">Your search plan</h1>
        <p className="max-w-xl text-muted-foreground">Bria keeps the list fresh as you go.</p>
      </div>

      {home.planError && (
        <p className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {home.planError}
        </p>
      )}

      <section className="rounded-3xl bg-ink p-6 text-white">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="num text-xs tracking-wide text-white/70 uppercase">Target role</p>
            <p className="mt-1 text-2xl font-semibold">{home.targetTitle ?? "Set your target role"}</p>
          </div>
          <span className="num rounded-full bg-white/10 px-3 py-1 text-xs">Stage {home.stageIndex} of 5</span>
        </div>
        <ol className="mt-6 grid grid-cols-5 gap-2">
          {STAGE_LABELS.map((label, index) => (
            <li key={label} className="flex flex-col gap-2">
              <span className={`h-1.5 rounded-full ${index < home.stageIndex ? "bg-mint" : "bg-white/20"}`} />
              <span className="text-[11px] text-white/70">{label}</span>
            </li>
          ))}
        </ol>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Applied" value={home.applied} />
          <Stat label="Reviewing" value={home.reviewing} />
          <Stat label="Interviews" value={home.interviews} />
          <Stat label="Resume" value={home.resumeScore ?? "—"} />
        </div>
        <div className="mt-6">
          <TargetRoleForm initial={home.targetTitle} />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <SearchPlanChecklist items={home.checklist} />
        <div className="flex flex-col gap-6">
          <section className="rounded-3xl border border-border bg-card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Top matches today</h2>
              <Link href="/app/jobs" className="text-sm font-medium text-brand">
                All jobs
              </Link>
            </div>
            {home.matches.length === 0 ? (
              <p className="text-sm text-muted-foreground">No matches yet. Add a resume and a target role to fill this list.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {home.matches.map((match) => (
                  <li key={match.id}>
                    <Link href="/app/jobs" className="flex items-center justify-between gap-3 rounded-2xl bg-muted px-4 py-3">
                      <span>
                        <span className="block font-medium">{match.title}</span>
                        <span className="text-sm text-muted-foreground">
                          {match.company}
                          {match.location ? ` · ${match.location}` : ""}
                        </span>
                      </span>
                      <span className="num text-sm font-semibold text-mint">
                        {match.matchPercentage != null ? `${match.matchPercentage}%` : "—"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-3xl bg-ink p-5 text-white">
            <p className="num text-xs tracking-wide text-white/70 uppercase">Upcoming</p>
            {home.nextInterview ? (
              <>
                <h2 className="mt-2 text-xl font-semibold">{home.nextInterview.jobTitle}</h2>
                <p className="text-sm text-white/70">{home.nextInterview.company}</p>
                <p className="num mt-1 text-xs text-white/70">{formatDateTime(home.nextInterview.scheduledAt)}</p>
                <div className="mt-4 flex gap-2">
                  <Button nativeButton={false} render={<Link href={`/app/practice?job=app:${home.nextInterview.applicationId}`} />} className="rounded-full bg-white text-ink hover:bg-white/90">
                    Practice now
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm text-white/70">No interview scheduled. Practice anyway so you are ready.</p>
                <Button nativeButton={false} render={<Link href="/app/practice" />} className="mt-4 rounded-full bg-white text-ink hover:bg-white/90">
                  Practice now
                </Button>
              </>
            )}
          </section>
        </div>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-semibold">AI tools</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Tool href="/app/resumes" title="Resume" body="Score, versions, and bullets" />
          <Tool href="/app/jobs" title="Job board" body="Matches to your resume" />
          {PRACTICE_TOOLS.map((tool) => (
            <Tool key={tool.href} href={tool.href} title={tool.label} body={tool.body} />
          ))}
          <Tool href="/app/chat" title="Chat with Bria" body="Ask about your search" />
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-2xl bg-white/10 px-3 py-3">
      <p className="num text-2xl font-semibold">{value}</p>
      <p className="text-xs text-white/70">{label}</p>
    </div>
  );
}

function Tool({ href, title, body }: { href: string; title: string; body: string }) {
  return (
    <Link href={href} className="rounded-3xl border border-border bg-card p-4 hover:bg-muted">
      <p className="font-medium">{title}</p>
      <p className="text-sm text-muted-foreground">{body}</p>
    </Link>
  );
}
