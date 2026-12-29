export function interviewColor(format: string): "blue" | "teal" | "orange" {
  return format === "phone" ? "teal" : format === "onsite" ? "orange" : "blue";
}
