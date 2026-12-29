import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadStaffApplication } from "@/lib/data/backoffice";
import { ApplicationPage } from "@/components/space/backoffice/application-page";

export const metadata: Metadata = { title: "Application" };

export default async function StaffApplicationPage({ params }: PageProps<"/staff/pipeline/[id]">) {
  const user = await requireRole(["staff", "admin"]);
  const { id } = await params;
  return <ApplicationPage result={await loadStaffApplication(id)} isAdmin={user.role === "admin"} back={{ href: "/staff/pipeline", label: "Pipeline" }} />;
}
