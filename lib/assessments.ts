export const ASSESSMENT_TYPES = [
  { id: "skills", label: "Skills", body: "Everyday workplace judgment and communication." },
  { id: "problem_solving", label: "Problem solving", body: "Prioritize, diagnose and fix problems at work." },
  { id: "critical_thinking", label: "Critical thinking", body: "Weigh evidence and spot weak conclusions." },
] as const;

export function assessmentLabel(type: string): string {
  return ASSESSMENT_TYPES.find((t) => t.id === type)?.label ?? type;
}

export const RETAKE_DAYS = 7;
