import type { Metadata } from "next";
import { markThreadRead } from "@/lib/actions/messages";
import { requireRole } from "@/lib/auth/session";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { LoadError, PageHeading } from "@/components/space/kit/page";
import { NotificationPreferences } from "@/components/space/notification-preferences/notification-preferences";
import { ChatThread } from "@/components/space/seeker-chat/chat-thread";

export const metadata: Metadata = { title: "Messages" };

const EVENTS = [
  { event: "candidate_ready", title: "New candidates", description: "When Bria submits someone for review." },
  { event: "job_order", title: "Job orders", description: "Status changes on your roles." },
  { event: "interview", title: "Interviews", description: "Scheduled and changed interviews." },
  { event: "timesheet", title: "Timesheets", description: "Weekly hours waiting for approval." },
  { event: "invoice", title: "Invoices", description: "New invoices from Bria." },
  { event: "message", title: "Messages", description: "Replies in this conversation." },
];

export default async function EmployerMessagesPage() {
  const user = await requireRole(["client"]);
  const supabase = await createClient();
  const { data: threadId, error } = await supabase.schema("api").rpc("ensure_my_thread");
  if (threadId) await markThreadRead(threadId);
  const [messages, prefs] = await Promise.all([
    threadId
      ? supabase.from("messages").select("id, body, sender_id, created_at").eq("thread_id", threadId).order("created_at", { ascending: false }).limit(200)
      : Promise.resolve({ data: [], error: null }),
    supabase.from("notification_preferences").select("muted_events, email_events").eq("user_id", user.id).maybeSingle(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Messages" description="Talk to Bria about your roles, candidates and billing." />
      <LoadError message={!threadId ? "Could not open your conversation. Try again shortly." : loadError(error ?? messages.error ?? prefs.error, "Could not load your messages.")} />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
        {threadId && (
          <ChatThread
            threadId={threadId}
            headingLevel={2}
            fill
            className="h-[calc(100svh-22rem)] min-h-[24rem] lg:h-[calc(100svh-13rem)]"
            title="Bria"
            subtitle="Your Agosto recruiter"
            emptyHint="Message Bria about your roles or candidates."
            initialMessages={[...(messages.data ?? [])].reverse().map((row) => ({
              id: row.id,
              body: row.body,
              mine: row.sender_id === user.id,
              createdAt: row.created_at,
            }))}
          />
        )}
        <NotificationPreferences events={EVENTS} muted={prefs.data?.muted_events ?? []} email={prefs.data?.email_events ?? []} />
      </div>
    </div>
  );
}
