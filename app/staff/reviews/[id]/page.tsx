import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadReview } from "@/lib/data/backoffice";
import { ApplicationPage } from "@/components/space/backoffice/application-page";

export const metadata: Metadata = { title: "Employer review" };

export default async function StaffReviewPage({ params }: PageProps<"/staff/reviews/[id]">) {
  const user = await requireRole(["staff", "admin"]);
  const { id } = await params;
  return <ApplicationPage result={await loadReview(id)} isAdmin={user.role === "admin"} back={{ href: "/staff/reviews", label: "Employer reviews" }} />;
}
