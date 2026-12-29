import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadNetworking } from "@/lib/data/seeker";
import { LoadError, PageHeading } from "@/components/space/kit/page";
import { NetworkingWorkspace } from "@/components/space/seeker-networking/networking-workspace";
import { PracticeNav } from "@/components/space/seeker-practice/practice-nav";

export const metadata: Metadata = { title: "Networking" };

export default async function NetworkingPage() {
  await requireRole(["seeker"]);
  const result = await loadNetworking();
  const contacts = result.ok ? result.data.contacts : [];
  const messages = result.ok ? [...contacts.flatMap((c) => c.outreach), ...result.data.unlinkedOutreach] : [];
  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Networking" description="Keep track of contacts and follow up on time." />
      <PracticeNav current="/app/networking" />
      <LoadError message={result.ok ? null : result.error} />
      <NetworkingWorkspace
        contacts={contacts.map((c) => ({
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
        messages={messages.map((m) => ({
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
