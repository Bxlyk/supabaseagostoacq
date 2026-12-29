import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { LoadError, PageHeading } from "@/components/space/kit/page";
import { NetworkingWorkspace } from "@/components/space/seeker-networking/networking-workspace";
import { PracticeNav } from "@/components/space/seeker-practice/practice-nav";

export const metadata: Metadata = { title: "Networking" };

export default async function NetworkingPage() {
  await requireRole(["seeker"]);
  const supabase = await createClient();
  const [contacts, messages] = await Promise.all([
    supabase
      .from("networking_contacts")
      .select("id, full_name, company, role_title, email, linkedin_url, relationship, status, last_contacted_at, next_follow_up_at, notes")
      .order("next_follow_up_at", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("outreach_messages").select("id, contact_id, goal, channel, subject, body, status, sent_at").order("created_at", { ascending: false }).limit(300),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Networking" description="Keep track of contacts and follow up on time." />
      <PracticeNav current="/app/networking" />
      <LoadError message={loadError(contacts.error ?? messages.error, "Could not load your contacts.")} />
      <NetworkingWorkspace
        contacts={(contacts.data ?? []).map((c) => ({
          id: c.id,
          fullName: c.full_name,
          company: c.company,
          roleTitle: c.role_title,
          email: c.email,
          linkedinUrl: c.linkedin_url,
          relationship: c.relationship,
          status: c.status,
          lastContactedAt: c.last_contacted_at,
          nextFollowUpAt: c.next_follow_up_at,
          notes: c.notes,
        }))}
        messages={(messages.data ?? []).map((m) => ({
          id: m.id,
          contactId: m.contact_id,
          goal: m.goal,
          channel: m.channel,
          subject: m.subject,
          body: m.body,
          status: m.status,
          sentAt: m.sent_at,
        }))}
      />
    </div>
  );
}
