import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadLearningHub } from "@/lib/data/seeker";
import { kindLabel } from "@/lib/learning";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LoadError, PageHeading, Panel } from "@/components/space/kit/page";
import { LearningHub } from "@/components/space/learning/learning-hub";
import { PracticeNav } from "@/components/space/seeker-practice/practice-nav";

export const metadata: Metadata = { title: "Learning hub" };

export default async function LearningPage() {
  await requireRole(["seeker"]);
  const result = await loadLearningHub();
  const items = result.ok ? result.data : [];
  const finished = items.filter((i) => i.completedAt).length;
  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Learning hub" description="Lessons, guides and templates for your search." />
      <PracticeNav current="/app/learning" />
      <LoadError message={result.ok ? null : result.error} />
      {result.ok &&
        (items.length === 0 ? (
          <EmptyState title="No lessons yet" description="New lessons from Agosto will appear here." action={{ label: "Back to practice", href: "/app/practice" }} />
        ) : (
          <>
            <Panel>
              <div className="flex justify-between text-sm">
                <span className="font-medium">Your progress</span>
                <span className="num text-muted-foreground">
                  {finished} of {items.length} done
                </span>
              </div>
              <Progress value={(finished / items.length) * 100} aria-label="Learning progress" className="**:data-[slot=progress-indicator]:bg-mint" />
            </Panel>
            <LearningHub
              courses={items.map((i) => ({
                href: `/app/learning/${i.slug}`,
                title: i.title,
                summary: i.summary,
                kind: kindLabel(i.kind),
                kindId: i.kind,
                tags: i.tags,
                done: Boolean(i.completedAt),
                premium: i.is_premium,
                locked: i.locked,
              }))}
            />
          </>
        ))}
    </div>
  );
}
