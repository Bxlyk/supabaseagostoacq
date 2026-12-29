import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { isUuid } from "@/lib/format";
import { ApplicationPage } from "@/components/space/backoffice/application-page";

export const metadata: Metadata = { title: "Application" };

export default async function StaffApplicationPage({ params }: PageProps<"/staff/pipeline/[id]">) {
  const user = await requireRole(["staff", "admin"]);
  const { id } = await params;
  if (!isUuid(id)) notFound();
  return <ApplicationPage id={id} isAdmin={user.role === "admin"} back={{ href: "/staff/pipeline", label: "Pipeline" }} />;
}
