import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { markThreadRead } from "@/lib/actions/messages";
import { ChatThread } from "@/components/space/seeker-chat/chat-thread";

export const metadata: Metadata = { title: "Messages" };

export default async function EmployerMessagesPage() {
  const user = await requireRole(["client"]);
  const supabase = await createClient();
  const { data: threadId, error } = await supabase.schema("api").rpc("ensure_my_thread");

  if (error || !threadId) {
    return (
      <p className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
        Could not open your conversation. Try again shortly.
      </p>
    );
  }

  await markThreadRead(threadId);
  const { data: rows } = await supabase
    .from("messages")
    .select("id, body, sender_id, created_at")
    .eq("thread_id", threadId)
    .order("created_at", { ascending: true });

  return (
    <ChatThread
      threadId={threadId}
      emptyHint="Message Bria about your roles or candidates."
      initialMessages={(rows ?? []).map((row) => ({
        id: row.id,
        body: row.body,
        mine: row.sender_id === user.id,
        createdAt: row.created_at,
      }))}
    />
  );
}
