import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { InboxPage } from "@/components/space/backoffice/inbox-page";

export const metadata: Metadata = { title: "Messages" };

export default async function StaffMessagesPage() {
  const user = await requireRole(["staff", "admin"]);
  return <InboxPage me={user.id} />;
}
