"use client";

import { useState } from "react";
import { CalendarClock, ExternalLink, Mail, Pencil, Plus, Send, Sparkles } from "lucide-react";
import { deleteContact, deleteOutreach, generateOutreach, markOutreachSent, saveContact, updateOutreach } from "@/lib/actions/seeker-tools";
import { createOutreach, setContactStatus } from "@/lib/actions/seeker-workspace";
import { zonedDateKey } from "@/lib/backoffice/time";
import { formatDate, humanize, safeHttpUrl } from "@/lib/format";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/space/dialog-block-08/confirm-dialog";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { ActionButton, AreaField, CopyButton, FormError, SelectField, TextField, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";
import { AiNote, Panel, StatusBadge } from "@/components/space/kit/page";
import { SplitWorkspace, toneClasses, type Tone } from "@/components/space/note-application-01/split-workspace";
import { initialsOf } from "@/components/space/portal-shell/nav-icons";
import { cn } from "@/lib/utils";

export type Contact = {
  id: string;
  fullName: string;
  company: string | null;
  roleTitle: string | null;
  email: string | null;
  linkedinUrl: string | null;
  relationship: string | null;
  status: string;
  lastContactedAt: string | null;
  nextFollowUpAt: string | null;
  notes: string | null;
};

export type Outreach = {
  id: string;
  contactId: string | null;
  goal: string;
  channel: string;
  subject: string | null;
  body: string;
  status: string;
  sentAt: string | null;
};

const opts = (values: string[]) => values.map((value) => ({ value, label: humanize(value) }));
const STATUSES = opts(["to_contact", "contacted", "replied", "meeting", "referred", "closed"]);
const RELATIONSHIPS = [{ value: "", label: "Not set" }, ...opts(["alumni", "former_colleague", "friend", "recruiter", "hiring_manager", "referral", "other"])];
const GOALS = opts(["referral", "informational", "follow_up", "cold_email", "thank_you"]);
const CHANNELS = [
  { value: "linkedin", label: "LinkedIn" },
  { value: "email", label: "Email" },
];
const STATUS_COLOR: Record<string, Tone> = { to_contact: "amber", contacted: "blue", replied: "teal", meeting: "teal", referred: "teal", closed: "primary" };

export function NetworkingWorkspace({ contacts, messages }: { contacts: Contact[]; messages: Outreach[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(contacts[0]?.id ?? null);
  const [editing, setEditing] = useState<Contact | "new" | null>(null);
  const selected = contacts.find((c) => c.id === selectedId) ?? contacts[0] ?? null;

  return (
    <>
      {selected ? (
        <SplitWorkspace
          items={contacts.map((c) => ({
            id: c.id,
            title: c.fullName,
            meta: c.company ?? c.roleTitle ?? "",
            tone: STATUS_COLOR[c.status] ?? "primary",
            badge: <StatusBadge status={c.status} />,
          }))}
          selectedId={selected.id}
          onSelect={setSelectedId}
          listTitle="All contacts"
          searchLabel="Search contacts"
          title="Contact"
          actions={
            <Button type="button" onClick={() => setEditing("new")} className="cursor-pointer rounded-full px-4">
              <Plus /> Add contact
            </Button>
          }
        >
          <ContactDetail key={selected.id} contact={selected} messages={messages.filter((m) => m.contactId === selected.id)} onEdit={() => setEditing(selected)} />
        </SplitWorkspace>
      ) : (
        <EmptyState title="No contacts yet" description="Add people who can refer you or share advice, then draft outreach." action={{ label: "Add contact", onClick: () => setEditing("new") }} />
      )}
      {messages.some((m) => !m.contactId) && (
        <Panel title="Other messages" eyebrow="No contact">
          {messages.filter((m) => !m.contactId).map((m) => (
            <OutreachCard key={`${m.id}-${m.status}`} message={m} />
          ))}
        </Panel>
      )}
      {editing && (
        <ContactDialog
          contact={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(id) => {
            setSelectedId(id);
            setEditing(null);
          }}
        />
      )}
    </>
  );
}

function ContactDetail({ contact, messages, onEdit }: { contact: Contact; messages: Outreach[]; onEdit: () => void }) {
  const { pending, error, run, call } = useAction();
  const [goal, setGoal] = useState("referral");
  const [channel, setChannel] = useState(contact.email && !contact.linkedinUrl ? "email" : "linkedin");
  const [writing, setWriting] = useState(false);
  const linkedin = safeHttpUrl(contact.linkedinUrl);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start gap-4">
        <Avatar className="size-12">
          <AvatarFallback>{initialsOf(contact.fullName, contact.fullName)}</AvatarFallback>
        </Avatar>
        <div className="min-w-48 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xl font-semibold">{contact.fullName}</h3>
            <StatusBadge status={contact.status} />
          </div>
          <p className="text-sm text-muted-foreground">{[contact.roleTitle, contact.company, contact.relationship && humanize(contact.relationship)].filter(Boolean).join(" · ")}</p>
          <div className="mt-2 flex flex-wrap gap-3 text-sm">
            {contact.email && (
              <a href={`mailto:${contact.email}`} className="flex min-h-11 items-center gap-1 text-brand">
                <Mail className="size-3.5" /> {contact.email}
              </a>
            )}
            {linkedin && (
              <a href={linkedin} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-1 text-brand">
                <ExternalLink className="size-3.5" /> LinkedIn
              </a>
            )}
          </div>
        </div>
        <div className="flex gap-1">
          <Button type="button" variant="outline" onClick={onEdit} className="cursor-pointer rounded-full px-3">
            <Pencil /> Edit
          </Button>
          <ConfirmDialog title="Delete this contact?" name={contact.fullName} onConfirm={async () => Boolean(await call(() => deleteContact(contact.id), "Contact deleted."))} />
        </div>
      </div>

      <SelectField
        label="Status"
        className="sm:max-w-xs"
        value={contact.status}
        disabled={pending}
        options={STATUSES}
        onChange={(e) => {
          const next = e.target.value;
          run(() => setContactStatus(contact.id, next), { success: "Status updated." });
        }}
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-muted p-3 text-sm">
          <p className="text-xs text-muted-foreground">Last contacted</p>
          {formatDate(contact.lastContactedAt)}
        </div>
        <div className="rounded-2xl bg-muted p-3 text-sm">
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <CalendarClock className="size-3" /> Next follow-up
          </p>
          <span data-testid="follow-up">{formatDate(contact.nextFollowUpAt)}</span>
        </div>
      </div>
      {contact.notes && <p className="text-sm whitespace-pre-wrap">{contact.notes}</p>}

      <form
        className="flex flex-col gap-3 rounded-2xl border border-border p-4"
        onSubmit={(event) => {
          event.preventDefault();
          run(() => generateOutreach({ contactId: contact.id, goal, channel }), { success: "Message drafted." });
        }}
      >
        <h4 className="font-semibold">Draft outreach</h4>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <SelectField label="Goal" value={goal} onChange={(e) => setGoal(e.target.value)} options={GOALS} />
          <SelectField label="Channel" value={channel} onChange={(e) => setChannel(e.target.value)} options={CHANNELS} />
          <div className="flex flex-wrap gap-2">
            <ActionButton variant="outline" disabled={pending} className="h-11" onClick={() => setWriting(true)}>
              <Pencil /> Write my own
            </ActionButton>
            <ActionButton type="submit" pending={pending} className="h-11">
              {!pending && <Sparkles />} Generate
            </ActionButton>
          </div>
        </div>
        <FormError message={error} />
        <AiNote />
      </form>

      <div className="flex flex-col gap-3">
        <h4 className="font-semibold">Messages</h4>
        {messages.length === 0 && <p className="text-sm text-muted-foreground">No messages for this contact yet.</p>}
        {messages.map((m) => (
          <OutreachCard key={`${m.id}-${m.status}`} message={m} />
        ))}
      </div>
      {writing && <WriteOutreach contact={contact} goal={goal} channel={channel} onClose={() => setWriting(false)} />}
    </div>
  );
}

function WriteOutreach({ contact, goal, channel, onClose }: { contact: Contact; goal: string; channel: string; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  return (
    <FormDialog
      title={`Write to ${contact.fullName}`}
      description={`${humanize(goal)} · ${channel === "linkedin" ? "LinkedIn" : "Email"}`}
      onClose={onClose}
      submitLabel="Save draft"
      pending={pending}
      error={error}
      disabled={!body.trim()}
      onSubmit={() => run(() => createOutreach({ contactId: contact.id, goal, channel, subject, body }), { success: "Draft saved.", then: onClose })}
    >
      {channel === "email" && <TextField label="Subject" maxLength={200} value={subject} onChange={(e) => setSubject(e.target.value)} />}
      <AreaField label="Message" rows={7} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} />
    </FormDialog>
  );
}

function OutreachCard({ message }: { message: Outreach }) {
  const { pending, run, call } = useAction();
  const [subject, setSubject] = useState(message.subject ?? "");
  const [body, setBody] = useState(message.body);
  const sent = message.status === "sent";
  const save = () => updateOutreach(message.id, { body, ...(message.channel === "email" && { subject }) });

  return (
    <div data-testid="outreach" className={cn("flex flex-col gap-3 rounded-xl p-4", toneClasses[sent ? "teal" : "primary"])}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-medium">
          {humanize(message.goal)} · {message.channel === "linkedin" ? "LinkedIn" : "Email"}
        </span>
        <StatusBadge status={message.status} label={sent ? `Sent ${formatDate(message.sentAt)}` : "Draft"} tone={sent ? "good" : "muted"} />
      </div>
      {message.channel === "email" && <Input aria-label="Subject" value={subject} readOnly={sent} onChange={(e) => setSubject(e.target.value)} className="bg-background" />}
      <Textarea aria-label="Message" rows={5} maxLength={5000} value={body} readOnly={sent} onChange={(e) => setBody(e.target.value)} className="bg-background" />
      <div className="flex flex-wrap gap-2">
        {!sent && (
          <>
            <ActionButton
              pending={pending}
              onClick={() =>
                run(
                  async () => {
                    const saved = await save();
                    return saved.ok ? markOutreachSent(message.id) : saved;
                  },
                  { success: "Marked sent. A follow-up is set." },
                )
              }
            >
              {!pending && <Send />} Mark sent
            </ActionButton>
            <ActionButton variant="outline" disabled={pending} onClick={() => run(save, { success: "Message saved." })}>
              Save
            </ActionButton>
          </>
        )}
        <CopyButton value={subject ? `${subject}\n\n${body}` : body} />
        <ConfirmDialog title="Delete this message?" name={humanize(message.goal)} onConfirm={async () => Boolean(await call(() => deleteOutreach(message.id), "Message deleted."))} />
      </div>
    </div>
  );
}

function ContactDialog({ contact, onClose, onSaved }: { contact: Contact | null; onClose: () => void; onSaved: (id: string) => void }) {
  const { pending, error, run } = useAction();
  const initialFollow = contact?.nextFollowUpAt ? zonedDateKey(new Date(contact.nextFollowUpAt)) : "";
  const [form, setForm] = useState({
    fullName: contact?.fullName ?? "",
    company: contact?.company ?? "",
    roleTitle: contact?.roleTitle ?? "",
    email: contact?.email ?? "",
    linkedinUrl: contact?.linkedinUrl ?? "",
    relationship: contact?.relationship ?? "",
    status: contact?.status ?? "to_contact",
    followUp: initialFollow,
    notes: contact?.notes ?? "",
  });
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{contact ? "Edit contact" : "Add contact"}</DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const { followUp, ...rest } = form;
            const nextFollowUpAt = followUp === initialFollow ? (contact?.nextFollowUpAt ?? null) : followUp ? new Date(`${followUp}T15:00:00Z`).toISOString() : null;
            run(() => saveContact({ ...rest, nextFollowUpAt }, contact?.id), { success: "Contact saved.", then: (r) => onSaved(r.data.contactId) });
          }}
        >
          <TextField label="Name" value={form.fullName} onChange={set("fullName")} required maxLength={200} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Company" value={form.company} onChange={set("company")} />
            <TextField label="Role" value={form.roleTitle} onChange={set("roleTitle")} />
            <TextField label="Email" type="email" value={form.email} onChange={set("email")} />
            <TextField label="LinkedIn URL" type="url" pattern="https?://.*" placeholder="https://" value={form.linkedinUrl} onChange={set("linkedinUrl")} />
            <SelectField label="Relationship" value={form.relationship} onChange={set("relationship")} options={RELATIONSHIPS} />
            <SelectField label="Status" value={form.status} onChange={set("status")} options={STATUSES} />
          </div>
          <TextField label="Next follow-up" type="date" value={form.followUp} onChange={set("followUp")} />
          <AreaField label="Notes" value={form.notes} onChange={set("notes")} rows={3} />
          <FormError message={error} />
          <DialogFooter>
            <ActionButton type="submit" pending={pending}>
              Save contact
            </ActionButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
