"use client";

import { useState } from "react";
import Link from "next/link";
import { ClipboardCheck, Plus, Trash2 } from "lucide-react";
import { regradeAssessment, saveAssessmentQuestion } from "@/lib/actions/assessments";
import { ASSESSMENT_TYPES, assessmentLabel } from "@/lib/assessments";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable, TitleCell } from "@/components/space/datatable-10/data-table";
import { ActionButton, AreaField, SelectField, TextField, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";
import { Panel, StatusBadge } from "@/components/space/kit/page";
import { PillTabs } from "@/components/space/kit/toolbar";
import { ToggleRow } from "@/components/space/user-profile-02/shared";

export type BankQuestion = { id: string; type: string; position: number; kind: "multiple_choice" | "open"; prompt: string; choices: string[]; correct: number | null; rubric: string | null; points: number; active: boolean };
export type Attempt = { id: string; name: string; code: string; type: string; status: string; score: number | null; at: string };

export function AssessmentBank({ questions, attempts }: { questions: BankQuestion[]; attempts: Attempt[] }) {
  const [type, setType] = useState<string>(ASSESSMENT_TYPES[0].id);
  const [editing, setEditing] = useState<BankQuestion | "new" | null>(null);
  const list = questions.filter((q) => q.type === type).sort((a, b) => a.position - b.position);
  return (
    <div className="flex flex-col gap-6">
      <Panel
        title="Question bank"
        action={
          <ActionButton onClick={() => setEditing("new")}>
            <Plus /> Add question
          </ActionButton>
        }
      >
        <PillTabs label="Assessment" value={type} onChange={setType} items={ASSESSMENT_TYPES.map((t) => ({ value: t.id, label: t.label, count: questions.filter((q) => q.type === t.id && q.active).length }))} />
        {list.length === 0 && <p className="text-sm text-muted-foreground">No questions for this assessment yet.</p>}
        <ol className="flex flex-col gap-2">
          {list.map((q) => (
            <li key={q.id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-4">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="text-sm font-medium">{q.prompt}</p>
                <p className="text-xs text-muted-foreground">
                  #{q.position} · {q.kind === "open" ? "Written answer" : `${q.choices.length} choices`} · {q.points} {q.points === 1 ? "point" : "points"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {!q.active && <StatusBadge status="inactive" label="Inactive" />}
                <ActionButton size="sm" variant="outline" onClick={() => setEditing(q)}>
                  Edit
                </ActionButton>
              </div>
            </li>
          ))}
        </ol>
      </Panel>
      <DataTable
        id="staff-assessments"
        title="Attempts"
        description="Recent seeker assessments."
        rows={attempts}
        empty="No one has taken an assessment yet."
        pageSize={10}
        columns={[
          { id: "seeker", header: "Seeker", cell: (a) => <Link href={`/staff/assessments/${a.id}`}><TitleCell icon={ClipboardCheck} title={a.name} subtitle={a.code} /></Link> },
          { id: "type", header: "Assessment", cell: (a) => assessmentLabel(a.type) },
          { id: "status", header: "Status", cell: (a) => <StatusBadge status={a.status} label={a.status === "submitted" ? "Needs grading" : undefined} /> },
          { id: "score", header: "Score", cell: (a) => <span className="num">{a.score ?? "—"}</span> },
          { id: "date", header: "Date", cell: (a) => formatDate(a.at) },
        ]}
      />
      {editing && <QuestionDialog question={editing === "new" ? null : editing} type={type} next={(list.at(-1)?.position ?? 0) + 1} onClose={() => setEditing(null)} />}
    </div>
  );
}

function QuestionDialog({ question, type: initialType, next, onClose }: { question: BankQuestion | null; type: string; next: number; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [type, setType] = useState(question?.type ?? initialType);
  const [kind, setKind] = useState<BankQuestion["kind"]>(question?.kind ?? "multiple_choice");
  const [prompt, setPrompt] = useState(question?.prompt ?? "");
  const [choices, setChoices] = useState(question?.choices.length ? question.choices : ["", ""]);
  const [correct, setCorrect] = useState(question?.correct ?? 0);
  const [rubric, setRubric] = useState(question?.rubric ?? "");
  const [points, setPoints] = useState(String(question?.points ?? 1));
  const [position, setPosition] = useState(String(question?.position ?? next));
  const [active, setActive] = useState(question?.active ?? true);
  const mc = kind === "multiple_choice";
  const pts = Number(points);
  const valid = prompt.trim().length >= 5 && pts >= 1 && pts <= 10 && (!mc || choices.every((c) => c.trim()));
  const remove = (i: number) => {
    setChoices((c) => c.filter((_, j) => j !== i));
    setCorrect((c) => (c === i ? 0 : c > i ? c - 1 : c));
  };
  return (
    <FormDialog
      title={question ? "Edit question" : "Add question"}
      onClose={onClose}
      submitLabel="Save question"
      pending={pending}
      error={error}
      disabled={!valid}
      onSubmit={() =>
        run(
          () =>
            saveAssessmentQuestion({
              questionId: question?.id,
              type,
              kind,
              prompt,
              choices: mc ? choices : [],
              correctChoice: mc ? correct : null,
              rubric: mc ? null : rubric,
              points: pts,
              position: Number(position) || 0,
              isActive: active,
            }),
          { success: "Question saved.", then: onClose },
        )
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Assessment" value={type} onChange={(e) => setType(e.target.value)} options={ASSESSMENT_TYPES.map((t) => ({ value: t.id, label: t.label }))} />
        <SelectField
          label="Answer type"
          value={kind}
          onChange={(e) => setKind(e.target.value === "open" ? "open" : "multiple_choice")}
          options={[{ value: "multiple_choice", label: "Multiple choice" }, { value: "open", label: "Written answer" }]}
        />
      </div>
      <AreaField label="Question" rows={3} maxLength={2000} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      {mc ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Choices (select the correct one)</legend>
          {choices.map((c, i) => (
            <div key={i} className="flex items-center gap-2">
              <input type="radio" name="correct" aria-label={`Choice ${i + 1} is correct`} checked={correct === i} onChange={() => setCorrect(i)} className="size-4 accent-mint" />
              <Input aria-label={`Choice ${i + 1}`} value={c} onChange={(e) => setChoices((all) => all.map((x, j) => (j === i ? e.target.value : x)))} />
              {choices.length > 2 && (
                <Button type="button" variant="ghost" size="icon" aria-label={`Remove choice ${i + 1}`} onClick={() => remove(i)}>
                  <Trash2 />
                </Button>
              )}
            </div>
          ))}
          {choices.length < 6 && (
            <ActionButton variant="ghost" size="sm" className="w-fit" onClick={() => setChoices((c) => [...c, ""])}>
              <Plus /> Add choice
            </ActionButton>
          )}
        </fieldset>
      ) : (
        <AreaField label="Grading rubric" maxLength={2000} value={rubric} onChange={(e) => setRubric(e.target.value)} hint="What a strong answer covers." />
      )}
      <div className="grid grid-cols-2 gap-4">
        <TextField label="Points" type="number" min={1} max={10} value={points} onChange={(e) => setPoints(e.target.value)} />
        <TextField label="Order" type="number" min={0} value={position} onChange={(e) => setPosition(e.target.value)} />
      </div>
      <ToggleRow title="Active" description="Include this question in new attempts." checked={active} onCheckedChange={setActive} />
    </FormDialog>
  );
}

export function RegradeButton({ id }: { id: string }) {
  const { pending, run } = useAction();
  return (
    <ActionButton pending={pending} onClick={() => run(() => regradeAssessment(id), { success: (r) => `Graded: ${r.data.score}.` })}>
      Run grading
    </ActionButton>
  );
}
