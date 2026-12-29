import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { isUuid } from "@/lib/format";
import { InboxPage } from "@/components/space/backoffice/inbox-page";

export const metadata: Metadata = { title: "Conversation" };

export default async function StaffThreadPage({ params }: PageProps<"/staff/messages/[id]">) {
  const user = await requireRole(["staff", "admin"]);
  const { id } = await params;
  if (!isUuid(id)) notFound();
  return <InboxPage me={user.id} threadId={id} />;
}
