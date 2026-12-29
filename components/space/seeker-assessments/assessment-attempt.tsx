"use client";

import { LinkButton } from "@/components/space/kit/link-button";
import { useState } from "react";
import { saveAssessmentAnswers, submitAssessment } from "@/lib/actions/assessments";
import { assessmentLabel } from "@/lib/assessments";
import { formatDate } from "@/lib/format";
import type { AssessmentAttempt, AssessmentQuestion } from "@/lib/seeker/assessments-data";
import { Textarea } from "@/components/ui/textarea";
import { ChoiceOption, StepCard, StepDone, StepList, StepProgress } from "@/components/space/forms-06/step-card";
import { FormError, useAction } from "@/components/space/kit/actions";
import { AiNote, PageHeading, Panel } from "@/components/space/kit/page";

type Answers = Record<string, number | string | null>;

const hasAnswer = (value: number | string | null | undefined) => typeof value === "number" || (typeof value === "string" && value.trim() !== "");

export function AssessmentAttemptView({ attempt, questions }: { attempt: AssessmentAttempt; questions: AssessmentQuestion[] }) {
  const { pending, error, run } = useAction();
  const [answers, setAnswers] = useState<Answers>(() => Object.fromEntries(questions.map((q) => [q.id, q.answer])));
  const [index, setIndex] = useState(() => Math.max(0, questions.findIndex((q) => !hasAnswer(q.answer))));
  const [direction, setDirection] = useState(1);
  const label = assessmentLabel(attempt.type);
  const back = { href: "/app/assessments", label: "Assessments" };

  if (attempt.status !== "in_progress") {
    const grading = attempt.status === "submitted";
    return (
      <div className="flex flex-col gap-6">
        <PageHeading back={back} eyebrow="Assessment" title={label} />
        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="flex flex-col gap-4">
            <StepDone
              title={grading ? "Submitted" : `${attempt.score ?? 0}%`}
              description={grading ? "Your written answers are being graded. You'll get a notification when the score is ready." : attempt.feedback}
              rows={[
                { label: "Points", value: grading ? "Pending" : `${attempt.points ?? 0} / ${attempt.maxPoints ?? 0}` },
                { label: "Submitted", value: formatDate(attempt.submittedAt) },
                { label: "Next attempt", value: attempt.retakeAt ? formatDate(attempt.retakeAt) : "Available now" },
              ]}
            >
              <LinkButton variant="outline" href="/app/assessments" className="rounded-full px-5">
                All assessments
              </LinkButton>
            </StepDone>
            <AiNote>Scores are calculated on the server. Written answers are graded by the placeholder model for now.</AiNote>
          </div>
          <Panel eyebrow="Breakdown" title="Your answers">
            {questions.length === 0 ? (
              <p className="text-sm text-muted-foreground">This attempt has a total score only.</p>
            ) : (
              <ol className="flex flex-col divide-y divide-border">
                {questions.map((q, i) => (
                  <li key={q.id} className="flex flex-col gap-1.5 py-3 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-medium">
                        {i + 1}. {q.prompt}
                      </p>
                      {q.result && (
                        <span className="num shrink-0 text-xs text-muted-foreground">
                          {q.result.points}/{q.result.maxPoints}
                        </span>
                      )}
                    </div>
                    <p className="text-muted-foreground whitespace-pre-wrap">
                      {typeof q.answer === "number" ? q.choices[q.answer] : q.answer || "No answer."}
                    </p>
                    {q.result?.feedback && <p className="text-xs text-muted-foreground">{q.result.feedback}</p>}
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>
      </div>
    );
  }

  const current = questions[index];
  const payload = () => Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, hasAnswer(v) ? v : null]));
  const save = () => saveAssessmentAnswers(attempt.id, payload());
  const go = (next: number) =>
    run(save, {
      then: () => {
        setDirection(next > index ? 1 : -1);
        setIndex(next);
      },
    });
  const submit = () =>
    run(
      async () => {
        const saved = await save();
        return saved.ok ? submitAssessment(attempt.id) : saved;
      },
      { success: (r) => (r.data.score != null ? `You scored ${r.data.score}%.` : "Assessment submitted.") },
    );
  const states = questions.map((q) => hasAnswer(answers[q.id]));

  if (!current) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeading back={back} title={label} description="This assessment has no questions right now." />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeading back={back} eyebrow={label} title={`Question ${index + 1} of ${questions.length}`} />
      <StepProgress states={states} current={index} />
      <FormError message={error} />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <StepCard
          step={index + 1}
          total={questions.length}
          direction={direction}
          eyebrow={`${current.kind === "open" ? "Written answer" : "Multiple choice"} · ${current.points} ${current.points === 1 ? "point" : "points"}`}
          title={current.prompt}
          pending={pending}
          nextLabel={index === questions.length - 1 ? "Submit assessment" : "Save & next"}
          onBack={() => go(index - 1)}
          onNext={() => (index === questions.length - 1 ? submit() : go(index + 1))}
        >
          {current.kind === "multiple_choice" ? (
            <div role="radiogroup" aria-label="Answers" className="flex flex-col gap-3">
              {current.choices.map((choice, i) => (
                <ChoiceOption
                  key={i}
                  group={`choice-${current.id}`}
                  marker={String.fromCharCode(65 + i)}
                  label={choice}
                  selected={answers[current.id] === i}
                  onSelect={() => setAnswers((a) => ({ ...a, [current.id]: i }))}
                />
              ))}
            </div>
          ) : (
            <Textarea
              aria-label="Your answer"
              rows={7}
              maxLength={5000}
              value={typeof answers[current.id] === "string" ? (answers[current.id] as string) : ""}
              onChange={(event) => setAnswers((a) => ({ ...a, [current.id]: event.target.value }))}
              placeholder="Write a specific example."
              className="min-h-36 rounded-lg border-border bg-transparent shadow-none focus-visible:ring-1"
            />
          )}
        </StepCard>
        <Panel eyebrow="Questions" className="h-fit">
          <StepList items={questions.map((q, i) => ({ id: q.id, label: q.prompt, done: states[i] }))} current={index} onSelect={pending ? undefined : go} />
          <p className="text-xs text-muted-foreground">
            {states.filter(Boolean).length} of {questions.length} answered. Unanswered questions score zero.
          </p>
        </Panel>
      </div>
    </div>
  );
}
