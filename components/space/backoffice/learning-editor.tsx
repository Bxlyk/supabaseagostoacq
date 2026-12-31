"use client";

import { useState } from "react";
import { BookOpen, Plus } from "lucide-react";
import { deleteLearningContent, setLearningPublished } from "@/lib/actions/programs";
import { saveLearningContent } from "@/lib/actions/seeker-tools";
import { safeHttpUrl } from "@/lib/format";
import { kindLabel, LEARNING_KINDS } from "@/lib/learning";
import { Button } from "@/components/ui/button";
import { DataTable, TitleCell } from "@/components/space/datatable-10/data-table";
import { ConfirmDialog } from "@/components/space/dialog-block-08/confirm-dialog";
import { ActionButton, AreaField, SelectField, TextField, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";
import { StatusBadge } from "@/components/space/kit/page";
import { ToggleRow } from "@/components/space/user-profile-02/shared";

export type LearningItem = { id: string; slug: string; kind: string; title: string; summary: string | null; body: string | null; url: string | null; tags: string[]; audience: string; premium: boolean; published: boolean; position: number };

const AUDIENCES = [
  { value: "seeker", label: "Seekers" },
  { value: "client", label: "Employers" },
  { value: "all", label: "Everyone" },
];

export function LearningEditor({ items, isAdmin }: { items: LearningItem[]; isAdmin: boolean }) {
  const { pending, run, call } = useAction();
  const [editing, setEditing] = useState<LearningItem | "new" | null>(null);
  return (
    <>
      <DataTable
        id="staff-learning"
        title="Content"
        description="Published items appear in the learning hub."
        rows={items}
        empty="No learning content yet. Add a lesson so seekers can find it in the hub."
        action={
          <ActionButton onClick={() => setEditing("new")}>
            <Plus /> New content
          </ActionButton>
        }
        columns={[
          { id: "title", header: "Title", cell: (i) => <TitleCell icon={BookOpen} title={i.title} subtitle={i.slug} /> },
          { id: "kind", header: "Type", cell: (i) => kindLabel(i.kind) },
          { id: "audience", header: "For", cell: (i) => AUDIENCES.find((a) => a.value === i.audience)?.label ?? i.audience },
          { id: "access", header: "Access", cell: (i) => (i.premium ? "Premium" : "Free") },
          { id: "status", header: "Status", cell: (i) => <StatusBadge status={i.published ? "published" : "draft"} /> },
          {
            id: "action",
            header: "Action",
            cell: (i) => (
              <div className="flex gap-1">
                <ActionButton size="sm" variant="outline" aria-label={`Edit ${i.title}`} onClick={() => setEditing(i)}>
                  Edit
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  disabled={pending}
                  aria-label={`${i.published ? "Unpublish" : "Publish"} ${i.title}`}
                  onClick={() => run(() => setLearningPublished(i.id, !i.published), { success: i.published ? "Content unpublished." : "Content published." })}
                >
                  {i.published ? "Unpublish" : "Publish"}
                </ActionButton>
                {isAdmin && (
                  <ConfirmDialog
                    title="Delete this content?"
                    name={i.title}
                    trigger={
                      <Button variant="ghost" size="sm" className="cursor-pointer rounded-full text-destructive" aria-label={`Delete ${i.title}`}>
                        Delete
                      </Button>
                    }
                    onConfirm={async () => Boolean(await call(() => deleteLearningContent(i.id), "Content deleted."))}
                  />
                )}
              </div>
            ),
          },
        ]}
      />
      {editing && <EditorDialog item={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100);

function EditorDialog({ item, onClose }: { item: LearningItem | null; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [title, setTitle] = useState(item?.title ?? "");
  const [slug, setSlug] = useState(item?.slug ?? "");
  const [kind, setKind] = useState(item?.kind ?? "lesson");
  const [audience, setAudience] = useState(item?.audience ?? "seeker");
  const [summary, setSummary] = useState(item?.summary ?? "");
  const [body, setBody] = useState(item?.body ?? "");
  const [url, setUrl] = useState(item?.url ?? "");
  const [tags, setTags] = useState(item?.tags.join(", ") ?? "");
  const [position, setPosition] = useState(String(item?.position ?? 0));
  const [premium, setPremium] = useState(item?.premium ?? false);
  const [published, setPublished] = useState(item?.published ?? false);
  const link = slug || slugify(title);
  const urlOk = !url.trim() || Boolean(safeHttpUrl(url.trim()));
  return (
    <FormDialog
      title={item ? "Edit content" : "New content"}
      onClose={onClose}
      submitLabel="Save content"
      pending={pending}
      error={error}
      disabled={title.trim().length < 2 || !link || !urlOk}
      onSubmit={() =>
        run(
          () =>
            saveLearningContent(
              { slug: link, kind, title, summary, body: body.trim() || null, url: url.trim() || null, tags: tags.split(","), audience, isPremium: premium, isPublished: published, position: Math.round(Number(position) || 0) },
              item?.id,
            ),
          { success: "Content saved.", then: onClose },
        )
      }
    >
      <TextField label="Title" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
      <TextField label="Link name" maxLength={100} value={slug} placeholder={slugify(title)} onChange={(e) => setSlug(e.target.value)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Type" value={kind} onChange={(e) => setKind(e.target.value)} options={LEARNING_KINDS} />
        <SelectField label="For" value={audience} onChange={(e) => setAudience(e.target.value)} options={AUDIENCES} />
      </div>
      <AreaField label="Summary" rows={2} maxLength={1000} value={summary} onChange={(e) => setSummary(e.target.value)} />
      <AreaField label="Body" rows={8} maxLength={100000} value={body} onChange={(e) => setBody(e.target.value)} />
      <TextField label="Link (optional)" type="url" maxLength={1000} value={url} onChange={(e) => setUrl(e.target.value)} hint={urlOk ? undefined : "Use a full https:// link."} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Tags" value={tags} onChange={(e) => setTags(e.target.value)} hint="Separate with commas." />
        <TextField label="Order" type="number" value={position} onChange={(e) => setPosition(e.target.value)} />
      </div>
      <ToggleRow title="Premium" description="Only Premium seekers can open it." checked={premium} onCheckedChange={setPremium} />
      <ToggleRow title="Published" description="Show it in the learning hub." checked={published} onCheckedChange={setPublished} />
    </FormDialog>
  );
}
