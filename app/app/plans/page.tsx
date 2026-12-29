import type { Metadata } from "next";
import { getMyPlanUsage } from "@/lib/actions/plans";
import { requireRole } from "@/lib/auth/session";
import { humanize } from "@/lib/format";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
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
  const user = await requireRole(["seeker"]);
  const supabase = await createClient();
  const [usage, limits, packages, sessions] = await Promise.all([
    getMyPlanUsage(),
    supabase.from("plan_limits").select("plan, tool, monthly_limit"),
    supabase.from("coaching_packages").select("id, title, description, price_cents, session_count").eq("is_published", true).order("price_cents"),
    supabase.from("coaching_sessions").select("id, package_id, status, scheduled_at, created_at, seeker_note, coaching_packages(title)").eq("seeker_id", user.id).order("created_at", { ascending: false }).limit(20),
  ]);
  const rows = usage.ok ? [...usage.data].sort((a, b) => ORDER.indexOf(a.tool) - ORDER.indexOf(b.tool)) : [];
  const plan = rows[0]?.plan ?? "free";
  const features = (p: string) =>
    (limits.data ?? [])
      .filter((l) => l.plan === p)
      .sort((a, b) => ORDER.indexOf(a.tool) - ORDER.indexOf(b.tool))
      .map((l) => (l.monthly_limit == null ? `Unlimited ${toolName(l.tool)}` : `${l.monthly_limit} ${toolName(l.tool, l.monthly_limit)} a month`));
  const paid = plan !== "free";

  return (
    <div className="flex flex-col gap-8">
      <PageHeading
        title="Plans & coaching"
        description={
          <span className="flex flex-wrap items-center gap-2">
            You&apos;re on {humanize(plan)}. Upgrade for unlimited tools, or add a coach.
            <Badge variant="secondary" className="num text-[10px] tracking-widest uppercase">
              Placeholder prices
            </Badge>
          </span>
        }
      />
      <LoadError message={!usage.ok ? usage.error : loadError(limits.error ?? packages.error ?? sessions.error, "Could not load your plan.")} />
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
      <PlanCards
        plans={[
          {
            name: "Free",
            price: "$0",
            period: "month",
            description: "Limited AI uses each month, plus the job board and tracker.",
            features: [...features("free"), "Job board and application tracker"],
            current: plan === "free",
            action: (
              <LinkButton href="/app/jobs" variant="outline" className="h-10 w-full">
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
            action: (
              <Button disabled className="h-10 w-full rounded-full bg-mint text-white">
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
              <Button disabled variant="outline" className="h-10 w-full rounded-full">
                Coming soon
              </Button>
            ),
          },
        ]}
      />
      <Coaching
        packages={(packages.data ?? []).map((p) => ({ id: p.id, title: p.title, description: p.description, priceCents: p.price_cents, sessions: p.session_count }))}
        sessions={(sessions.data ?? []).map((s) => ({
          id: s.id,
          packageId: s.package_id,
          title: s.coaching_packages?.title ?? "Coaching session",
          status: s.status,
          scheduledAt: s.scheduled_at,
          createdAt: s.created_at,
          note: s.seeker_note,
        }))}
      />
      <p className="text-center text-xs text-muted-foreground">Prices are placeholders. Payments aren&apos;t turned on yet.</p>
    </div>
  );
}
