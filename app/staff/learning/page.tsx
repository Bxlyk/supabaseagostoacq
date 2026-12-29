import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { LearningEditor } from "@/components/space/backoffice/learning-editor";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Learning content" };

export default async function StaffLearningPage() {
  await requireRole(["staff", "admin"]);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("learning_content")
    .select("id, slug, kind, title, summary, body, url, tags, audience, is_premium, is_published, position")
    .order("position")
    .order("created_at")
    .limit(300);
  return (
    <BackOfficePage title="Learning content" description="Write and publish lessons, guides and templates.">
      <LoadError message={loadError(error, "Could not load learning content.")} />
      {!error && (
        <LearningEditor
          items={(data ?? []).map((c) => ({ id: c.id, slug: c.slug, kind: c.kind, title: c.title, summary: c.summary, body: c.body, url: c.url, tags: c.tags, audience: c.audience, premium: c.is_premium, published: c.is_published, position: c.position }))}
        />
      )}
    </BackOfficePage>
  );
}
