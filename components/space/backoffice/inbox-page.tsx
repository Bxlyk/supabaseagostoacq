import { notFound } from "next/navigation";
import { markThreadRead } from "@/lib/actions/messages";
import { loadStaff } from "@/lib/backoffice/people";
import { loadEmployerOptions, loadStaffInbox, loadStaffThread } from "@/lib/data/backoffice";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { NewConversation } from "@/components/space/backoffice/conversation-button";
import { InboxList, ThreadAssignee } from "@/components/space/backoffice/inbox-list";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LinkButton } from "@/components/space/kit/link-button";
import { LoadError } from "@/components/space/kit/page";
import { ChatThread } from "@/components/space/seeker-chat/chat-thread";

export async function InboxPage({ me, threadId }: { me: string; threadId?: string }) {
  if (threadId) await markThreadRead(threadId);
  const [inbox, employers, staff, thread] = await Promise.all([
    loadStaffInbox(),
    loadEmployerOptions(),
    threadId ? loadStaff() : Promise.resolve({ staff: [], error: null }),
    threadId ? loadStaffThread(threadId, { limit: 200 }) : Promise.resolve(null),
  ]);
  const rows = inbox.ok ? inbox.data : [];
  const active = threadId ? rows.find((r) => r.thread_id === threadId) : undefined;
  if (threadId && inbox.ok && !active) notFound();
  const lines = thread?.ok ? thread.data.messages : [];
  const waiting = rows.filter((r) => r.awaiting_reply).length;

  return (
    <BackOfficePage
      title="Messages"
      description={waiting ? `${waiting} ${waiting === 1 ? "conversation is" : "conversations are"} waiting for a reply.` : "Conversations with seekers and employers."}
      back={threadId ? { href: "/staff/messages", label: "All conversations" } : undefined}
      actions={<NewConversation employers={employers.ok ? employers.data.map(({ id, company }) => ({ id, company })) : []} />}
    >
      <LoadError message={!inbox.ok ? inbox.error : thread && !thread.ok ? thread.error : !employers.ok ? employers.error : staff.error?.message} />
      {inbox.ok &&
        (rows.length === 0 ? (
          <EmptyState title="No conversations yet" description="Start a conversation, or wait for a seeker or employer to write." />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[23rem_minmax(0,1fr)] lg:items-start">
            <div className={cn("min-w-0", active && "hidden lg:block")}>
              <InboxList
                me={me}
                activeId={threadId}
                threads={rows.map((r) => ({
                  id: r.thread_id,
                  kind: r.kind,
                  label: r.owner_label,
                  code: r.candidate_code,
                  preview: r.last_message_preview,
                  lastAt: r.last_message_at,
                  fromOwner: Boolean(r.last_message_from_owner),
                  awaiting: r.awaiting_reply,
                  unread: r.unread_count,
                  assigneeId: r.assigned_staff_id,
                  assignee: r.assigned_staff_id ? (r.assigned_staff_name ?? "Assigned") : null,
                }))}
              />
            </div>
            {active ? (
              <ChatThread
                key={active.thread_id}
                threadId={active.thread_id}
                headingLevel={2}
                title={active.owner_label}
                subtitle={[active.candidate_code ?? "Employer", active.awaiting_reply && active.owner_waiting_since ? `Waiting since ${formatDateTime(active.owner_waiting_since)}` : null].filter(Boolean).join(" · ")}
                emptyHint="No messages yet. Say hello."
                headerAction={
                  <div className="flex flex-wrap items-center gap-2">
                    <LinkButton href={`/staff/people/${active.owner_id}`} variant="ghost" size="sm">Profile</LinkButton>
                    <ThreadAssignee threadId={active.thread_id} value={active.assigned_staff_id} staff={staff.staff} />
                  </div>
                }
                initialMessages={lines.map((m) => ({
                  id: m.id,
                  body: m.body,
                  mine: !m.fromOwner,
                  createdAt: m.created_at,
                  author: !m.fromOwner && m.sender_id !== me ? m.senderName : undefined,
                }))}
              />
            ) : (
              <div className="hidden lg:block">
                <EmptyState title="Pick a conversation" description="Choose someone on the left to read and reply." />
              </div>
            )}
          </div>
        ))}
    </BackOfficePage>
  );
}
