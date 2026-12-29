import type { LucideIcon } from "lucide-react";

export type Severity = "critical" | "high" | "medium" | "low";

export type PrState = "open" | "draft" | "merged";

export type Person = {
  id: string;
  name: string;
  initials: string;
  image?: string;
};

export type Bug = {
  id: string;
  key: string;
  title: string;
  severity: Severity;
  environment: "Production" | "Staging";
  area: string;
  assignee: Person;
  comments: number;
  reported: string;
  pr?: { number: number; state: PrState };
};

export type Column = {
  id: string;
  title: string;
  icon: LucideIcon;
  iconClassName: string;
  bugs: Bug[];
};

export type NewBugValues = {
  title: string;
  severity: Severity;
  area: string;
  environment: Bug["environment"];
  assigneeId: string;
};
