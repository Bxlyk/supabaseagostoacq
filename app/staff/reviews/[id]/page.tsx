import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { isUuid } from "@/lib/format";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { ApplicationPage } from "@/components/space/backoffice/application-page";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Employer review" };

export default async function StaffReviewPage({ params }: PageProps<"/staff/reviews/[id]">) {
  const user = await requireRole(["staff", "admin"]);
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.from("candidate_reviews").select("application_id").eq("id", id).maybeSingle();
  if (error) return <div className="p-6"><LoadError message={loadError(error, "Could not load this review.")} /></div>;
  if (!data) notFound();
  return <ApplicationPage id={data.application_id} isAdmin={user.role === "admin"} back={{ href: "/staff/reviews", label: "Employer reviews" }} />;
}
