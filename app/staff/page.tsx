import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadBackOfficeHome } from "@/lib/backoffice/home-data";
import BackOfficeHome from "@/components/space/dashboard-shell-13/back-office-home";

export const metadata: Metadata = { title: "Staff overview" };

export default async function StaffHomePage() {
  const user = await requireRole(["staff", "admin"]);
  const data = await loadBackOfficeHome(user.fullName);
  return <BackOfficeHome data={data} role={user.role === "admin" ? "admin" : "staff"} />;
}
