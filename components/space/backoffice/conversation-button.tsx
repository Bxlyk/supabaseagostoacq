"use client";

import { useState } from "react";
import { MessageSquarePlus } from "lucide-react";
import { startConversation } from "@/lib/actions/backoffice";
import { SeekerPicker, type SeekerChoice } from "@/components/space/backoffice/seeker-picker";
import { ActionButton, AreaField, SelectField, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";
import { PillTabs } from "@/components/space/kit/toolbar";

/** Opens the staff conversation with one seeker or employer. */
export function MessageButton({ ownerId, label = "Message" }: { ownerId: string; label?: string }) {
  const { pending, run, router } = useAction();
  return (
    <ActionButton variant="outline" pending={pending} onClick={() => run(() => startConversation(ownerId), { then: (r) => router.push(`/staff/messages/${r.data.threadId}`) })}>
      {!pending && <MessageSquarePlus />} {label}
    </ActionButton>
  );
}

export function NewConversation({ employers }: { employers: { id: string; company: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ActionButton onClick={() => setOpen(true)}>
        <MessageSquarePlus /> New conversation
      </ActionButton>
      {open && <ConversationDialog employers={employers} onClose={() => setOpen(false)} />}
    </>
  );
}

function ConversationDialog({ employers, onClose }: { employers: { id: string; company: string }[]; onClose: () => void }) {
  const { pending, error, run, router } = useAction();
  const [kind, setKind] = useState<"seeker" | "client">("seeker");
  const [seeker, setSeeker] = useState<SeekerChoice | null>(null);
  const [clientId, setClientId] = useState(employers[0]?.id ?? "");
  const [body, setBody] = useState("");
  const ownerId = kind === "seeker" ? seeker?.id : clientId;
  return (
    <FormDialog
      title="New conversation"
      description="Opens the existing conversation if there is one."
      onClose={onClose}
      submitLabel={body.trim() ? "Send and open" : "Open conversation"}
      pending={pending}
      error={error}
      disabled={!ownerId}
      onSubmit={() =>
        ownerId &&
        run(() => startConversation(ownerId, body), {
          then: (r) => {
            onClose();
            router.push(`/staff/messages/${r.data.threadId}`);
          },
        })
      }
    >
      <PillTabs label="Who to message" value={kind} onChange={setKind} items={[{ value: "seeker", label: "Job seeker" }, { value: "client", label: "Employer" }]} />
      {kind === "seeker" ? (
        <SeekerPicker label="Job seeker" value={seeker} onChange={setSeeker} />
      ) : (
        <SelectField label="Employer" value={clientId} onChange={(e) => setClientId(e.target.value)} options={employers.map((e) => ({ value: e.id, label: e.company }))} />
      )}
      <AreaField label="First message (optional)" rows={3} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} />
    </FormDialog>
  );
}
