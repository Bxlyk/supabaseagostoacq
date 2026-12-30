"use client";

import { useState } from "react";
import { CircleCheck, RotateCcw } from "lucide-react";
import { setLessonComplete } from "@/lib/actions/seeker-tools";
import { kindLabel, LEARNING_KINDS } from "@/lib/learning";
import { ActionButton, useAction } from "@/components/space/kit/actions";
import { PillTabs, SearchInput } from "@/components/space/kit/toolbar";
import { CourseCard, type Course } from "@/components/space/widget-03/course-card";

export function LearningHub({ courses }: { courses: (Course & { kindId: string })[] }) {
  const [kind, setKind] = useState("all");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = courses.filter((c) => (kind === "all" || c.kindId === kind) && (!q || `${c.title} ${c.summary ?? ""} ${c.tags.join(" ")}`.toLowerCase().includes(q)));
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <SearchInput value={query} onChange={setQuery} label="Search lessons" className="sm:w-full" />
        <PillTabs label="Type" value={kind} onChange={setKind} items={[{ value: "all", label: "All" }, ...LEARNING_KINDS.filter((k) => courses.some((c) => c.kindId === k.value)).map((k) => ({ value: k.value, label: `${kindLabel(k.value)}s` }))]} />
      </div>
      {shown.length === 0 && <p className="text-sm text-muted-foreground">Nothing matches your search.</p>}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((c, i) => (
          <CourseCard key={c.href} course={c} index={i} />
        ))}
      </div>
    </div>
  );
}

export function CompleteButton({ id, done }: { id: string; done: boolean }) {
  const { pending, run } = useAction();
  return (
    <ActionButton variant={done ? "outline" : "default"} pending={pending} onClick={() => run(() => setLessonComplete(id, !done), { success: done ? "Marked not done." : "Marked complete." })}>
      {done ? <RotateCcw /> : <CircleCheck />} {done ? "Mark not done" : "Mark complete"}
    </ActionButton>
  );
}
