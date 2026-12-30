import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadPlans } from "@/lib/data/seeker";
import { humanize } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { LinkButton } from "@/components/space/kit/link-button";
import { LoadError, PageHeading, Panel } from "@/components/space/kit/page";
import { PlanCards } from "@/components/space/pricing-10/plan-cards";
import { Coaching } from "@/components/space/seeker-plans/coaching";

export const metadata: Metadata = { title: "Plans & coaching" };

const TOOLS: Record<string, [string, string]> = {
  resume_score: ["resume score", "resume scores"],
  job_match: ["job match refresh", "job match refreshes"],
  rewrite: ["AI rewrite", "AI rewrites"],
  cover_letter: ["cover letter", "cover letters"],
  outreach: ["outreach draft", "outreach drafts"],
  mock_interview: ["mock interview", "mock interviews"],
};
const ORDER = Object.keys(TOOLS);
const toolName = (t: string, n = 2) => (TOOLS[t] ?? [humanize(t), humanize(t)])[n === 1 ? 0 : 1];

export default async function PlansPage() {
  await requireRole(["seeker"]);
  const result = await loadPlans();
  const data = result.ok ? result.data : { plan: "free", usage: [], limits: [], packages: [], sessions: [] };
  const rows = data.usage.map((r) => ({ ...r, monthlyLimit: r.monthly_limit })).sort((a, b) => ORDER.indexOf(a.tool) - ORDER.indexOf(b.tool));
  const plan = data.plan;
  const features = (p: string) =>
    data.limits
      .filter((l) => l.plan === p)
      .sort((a, b) => ORDER.indexOf(a.tool) - ORDER.indexOf(b.tool))
      .map((l) => (l.monthly_limit == null ? `Unlimited ${toolName(l.tool)}` : `${l.monthly_limit} ${toolName(l.tool, l.monthly_limit)} a month`));
  const paid = plan !== "free";
  const rewrite = rows.find((r) => r.tool === "rewrite");
  const heading =
    rewrite?.monthlyLimit != null
      ? `You've used ${rewrite.used} of ${rewrite.monthlyLimit} free AI rewrites this month`
      : "Plans & coaching";

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title={heading}
        description={
          <span className="flex flex-wrap items-center gap-2">
            Upgrade for unlimited tools, or add a coach.
            <Badge variant="secondary" className="num text-[10px] tracking-widest uppercase">
              Placeholder prices
            </Badge>
          </span>
        }
      />
      <LoadError message={result.ok ? null : result.error} />
      <PlanCards
        plans={[
          {
            name: "Free",
            price: "$0",
            period: "month",
            description: "Limited AI uses each month, plus the job board and tracker.",
            features: [...features("free"), "Job board and application tracker"],
            current: plan === "free",
            compactOnPhone: plan === "free",
            action: (
              <LinkButton href="/app/jobs" variant="outline" className="h-11 w-full">
                Browse jobs
              </LinkButton>
            ),
          },
          {
            name: plan === "coaching" ? "Coaching" : "Premium",
            price: "$[PRICE]",
            period: "month",
            description: "Use every AI tool as often as you need.",
            features: features(plan === "coaching" ? "coaching" : "premium"),
            current: paid,
            highlight: "Most popular",
            compactOnPhone: paid,
            action: (
              <Button disabled className="h-11 w-full rounded-full">
                {paid ? "Your plan" : "Upgrade coming soon"}
              </Button>
            ),
          },
          {
            name: "Pay as you go",
            price: "$1",
            period: "rewrite",
            description: "Stay on Free and unlock single AI bullet rewrites when you need them.",
            features: ["No subscription", "Pay only for the rewrites you unlock"],
            action: (
              <LinkButton href="/app/resumes" variant="outline" className="h-11 w-full">
                Go to resume
              </LinkButton>
            ),
          },
        ]}
      />
      <Coaching
        packages={data.packages.map((p) => ({ id: p.id, title: p.title, description: p.description, priceCents: p.price_cents, sessions: p.session_count }))}
        sessions={data.sessions.map((s) => ({
          id: s.id,
          packageId: s.package_id,
          title: s.coaching_packages?.title ?? "Coaching session",
          status: s.status,
          scheduledAt: s.scheduled_at,
          createdAt: s.created_at,
          note: s.seeker_note,
        }))}
      />
      {rows.length > 0 && (
        <Panel title="This month" eyebrow={`${humanize(plan)} plan usage`}>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((r) => (
              <li key={r.tool} className="flex flex-col gap-2">
                <div className="flex justify-between gap-2 text-sm">
                  <span className="first-letter:uppercase">{toolName(r.tool)}</span>
                  <span className="num text-muted-foreground">{r.monthlyLimit == null ? `${r.used} used` : `${r.used} of ${r.monthlyLimit}`}</span>
                </div>
                {r.monthlyLimit != null && (
                  <Progress
                    value={r.monthlyLimit ? Math.min(100, (r.used / r.monthlyLimit) * 100) : 100}
                    aria-label={`${toolName(r.tool)} used`}
                    className={r.remaining === 0 ? "**:data-[slot=progress-indicator]:bg-chart-3" : "**:data-[slot=progress-indicator]:bg-mint"}
                  />
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <p className="text-center text-xs text-muted-foreground">Prices are placeholders. Payments aren&apos;t turned on yet.</p>
    </div>
  );
}
