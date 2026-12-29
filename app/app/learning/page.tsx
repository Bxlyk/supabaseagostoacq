import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { kindLabel } from "@/lib/learning";
import { hasPremium } from "@/lib/seeker/learning-data";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LoadError, PageHeading, Panel } from "@/components/space/kit/page";
import { LearningHub } from "@/components/space/learning/learning-hub";
import { PracticeNav } from "@/components/space/seeker-practice/practice-nav";

export const metadata: Metadata = { title: "Learning hub" };

export default async function LearningPage() {
  const user = await requireRole(["seeker"]);
  const supabase = await createClient();
  const [content, progress, premium] = await Promise.all([
    supabase.from("learning_content").select("id, slug, kind, title, summary, tags, is_premium").eq("is_published", true).order("position").order("created_at").limit(200),
    supabase.from("learning_progress").select("content_id, completed_at").eq("user_id", user.id),
    hasPremium(user.id),
  ]);
  const done = new Set((progress.data ?? []).filter((p) => p.completed_at).map((p) => p.content_id));
  const items = content.data ?? [];
  const finished = items.filter((i) => done.has(i.id)).length;
  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Learning hub" description="Lessons, guides and templates for your search." />
      <PracticeNav current="/app/learning" />
      <LoadError message={loadError(content.error ?? progress.error, "Could not load the learning hub.")} />
      {!content.error &&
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
                done: done.has(i.id),
                premium: i.is_premium,
                locked: i.is_premium && !premium,
              }))}
            />
          </>
        ))}
    </div>
  );
}
