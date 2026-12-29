import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExternalLink, Lock } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { safeHttpUrl } from "@/lib/format";
import { kindLabel } from "@/lib/learning";
import { hasPremium } from "@/lib/seeker/learning-data";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { CopyButton } from "@/components/space/kit/actions";
import { LinkButton } from "@/components/space/kit/link-button";
import { LoadError, PageHeading, Panel } from "@/components/space/kit/page";
import { CompleteButton } from "@/components/space/learning/learning-hub";

export const metadata: Metadata = { title: "Learning hub" };

export default async function LessonPage({ params }: PageProps<"/app/learning/[slug]">) {
  const user = await requireRole(["seeker"]);
  const { slug } = await params;
  const supabase = await createClient();
  const { data: item, error } = await supabase.from("learning_content").select("id, kind, title, summary, body, url, tags, is_premium").eq("slug", slug).eq("is_published", true).maybeSingle();
  if (error) return <LoadError message={loadError(error, "Could not load this lesson.")} />;
  if (!item) notFound();
  const [progress, premium] = await Promise.all([
    supabase.from("learning_progress").select("completed_at").eq("user_id", user.id).eq("content_id", item.id).maybeSingle(),
    item.is_premium ? hasPremium(user.id) : Promise.resolve(true),
  ]);
  const url = safeHttpUrl(item.url);
  const done = Boolean(progress.data?.completed_at);
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeading title={item.title} description={item.summary ?? undefined} eyebrow={kindLabel(item.kind)} back={{ href: "/app/learning", label: "Learning hub" }} />
      {item.tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {item.tags.map((t) => (
            <Badge key={t} variant="secondary">
              {t}
            </Badge>
          ))}
        </div>
      )}
      {!premium ? (
        <Panel title="Premium content">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Lock className="size-4" /> This {kindLabel(item.kind).toLowerCase()} is included with Premium.
          </p>
          <LinkButton href="/app/plans" className="w-fit">
            See plans
          </LinkButton>
        </Panel>
      ) : (
        <Panel>
          {item.body ? <div className="leading-relaxed whitespace-pre-line wrap-break-word">{item.body}</div> : !url && <p className="text-muted-foreground">No content yet.</p>}
          <div className="flex flex-wrap gap-2">
            {url && (
              <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand">
                {item.kind === "video" ? "Watch video" : "Open resource"} <ExternalLink className="size-4" />
              </a>
            )}
            {item.kind === "template" && item.body && <CopyButton value={item.body} label="Copy template" />}
          </div>
          <div className="border-t pt-4">
            <CompleteButton id={item.id} done={done} />
          </div>
        </Panel>
      )}
    </div>
  );
}
