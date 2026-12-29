export const LEARNING_KINDS = [
  { value: "lesson", label: "Lesson" },
  { value: "guide", label: "Guide" },
  { value: "template", label: "Template" },
  { value: "video", label: "Video" },
] as const;

export const kindLabel = (k: string) => LEARNING_KINDS.find((x) => x.value === k)?.label ?? k;
