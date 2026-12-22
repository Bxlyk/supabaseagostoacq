import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadBackOfficeHome } from "@/lib/backoffice/home-data";
import BackOfficeHome from "@/components/space/dashboard-shell-13/back-office-home";

export const metadata: Metadata = { title: "Admin overview" };

export default async function AdminHomePage() {
  const user = await requireRole(["admin"]);
  const data = await loadBackOfficeHome(user.fullName);
  return <BackOfficeHome data={data} role="admin" />;
}
