import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadStaffLearningContent } from "@/lib/data/admin";
import { LearningEditor } from "@/components/space/backoffice/learning-editor";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Learning content" };

export default async function StaffLearningPage() {
  const user = await requireRole(["staff", "admin"]);
  const result = await loadStaffLearningContent();
  return (
    <BackOfficePage title="Learning content" description="Write and publish lessons, guides and templates.">
      <LoadError message={result.ok ? null : result.error} />
      {result.ok && (
        <LearningEditor
          isAdmin={user.role === "admin"}
          items={result.data.map((c) => ({ id: c.id, slug: c.slug, kind: c.kind, title: c.title, summary: c.summary, body: c.body, url: c.url, tags: c.tags, audience: c.audience, premium: c.is_premium, published: c.is_published, position: c.position }))}
        />
      )}
    </BackOfficePage>
  );
}
