import {
  CircleCheck,
  CircleDashed,
  CircleDot,
  GitPullRequest,
} from "lucide-react";
import type {
  Column,
  Person,
  Severity,
} from "@/components/shadcn-space/blocks/kanban-application-03/types";

const AVATAR =
  "https://images.shadcnspace.com/assets/shadcn-dashboard/profile/";

export const PEOPLE: Person[] = [
  {
    id: "p1",
    name: "Marcus Lee",
    initials: "ML",
    image: AVATAR + "user-1.webp",
  },
  {
    id: "p2",
    name: "Priya Nandan",
    initials: "PN",
    image: AVATAR + "user-2.webp",
  },
  {
    id: "p3",
    name: "Sofia Alvarez",
    initials: "SA",
    image: AVATAR + "user-3.webp",
  },
  {
    id: "p4",
    name: "Daniel Kim",
    initials: "DK",
    image: AVATAR + "user-4.webp",
  },
];

const [marcus, priya, sofia, daniel] = PEOPLE;

export const SEVERITIES: {
  id: Severity;
  label: string;
  className: string;
  dotClassName: string;
}[] = [
  {
    id: "critical",
    label: "Critical",
    className: "border-destructive/30 bg-destructive/10 text-destructive",
    dotClassName: "bg-destructive",
  },
  {
    id: "high",
    label: "High",
    className: "border-chart-1/30 bg-chart-1/10 text-chart-1",
    dotClassName: "bg-chart-1",
  },
  {
    id: "medium",
    label: "Medium",
    className: "border-chart-4/30 bg-chart-4/10 text-chart-4",
    dotClassName: "bg-chart-4",
  },
  {
    id: "low",
    label: "Low",
    className: "border-chart-3/30 bg-chart-3/10 text-chart-3",
    dotClassName: "bg-chart-3",
  },
];

export const AREAS = ["Auth", "Billing", "Dashboard", "API", "Reports"];

export const initialColumns: Column[] = [
  {
    id: "triage",
    title: "Triage",
    icon: CircleDashed,
    iconClassName: "text-muted-foreground",
    bugs: [
      {
        id: "b1",
        key: "BUG-214",
        title: "Checkout fails when coupon and tax are both applied",
        severity: "critical",
        environment: "Production",
        area: "Billing",
        assignee: priya,
        comments: 6,
        reported: "2h ago",
      },
      {
        id: "b2",
        key: "BUG-213",
        title: "Date picker shows wrong month in Safari",
        severity: "medium",
        environment: "Production",
        area: "Dashboard",
        assignee: sofia,
        comments: 2,
        reported: "5h ago",
      },
      {
        id: "b3",
        key: "BUG-209",
        title: "Tooltip overlaps chart legend on small screens",
        severity: "low",
        environment: "Staging",
        area: "Reports",
        assignee: daniel,
        comments: 0,
        reported: "1d ago",
      },
    ],
  },
  {
    id: "in-progress",
    title: "In Progress",
    icon: CircleDot,
    iconClassName: "text-chart-4",
    bugs: [
      {
        id: "b4",
        key: "BUG-207",
        title: "Session expires during long report exports",
        severity: "high",
        environment: "Production",
        area: "Auth",
        assignee: marcus,
        comments: 4,
        reported: "1d ago",
        pr: { number: 482, state: "draft" },
      },
      {
        id: "b5",
        key: "BUG-205",
        title: "Webhook retries send duplicate events",
        severity: "critical",
        environment: "Production",
        area: "API",
        assignee: daniel,
        comments: 9,
        reported: "2d ago",
        pr: { number: 479, state: "open" },
      },
    ],
  },
  {
    id: "in-review",
    title: "In Review",
    icon: GitPullRequest,
    iconClassName: "text-chart-5",
    bugs: [
      {
        id: "b6",
        key: "BUG-201",
        title: "CSV export drops rows with special characters",
        severity: "high",
        environment: "Production",
        area: "Reports",
        assignee: sofia,
        comments: 3,
        reported: "3d ago",
        pr: { number: 475, state: "open" },
      },
      {
        id: "b7",
        key: "BUG-198",
        title: "Invite email link opens the wrong workspace",
        severity: "medium",
        environment: "Staging",
        area: "Auth",
        assignee: priya,
        comments: 1,
        reported: "4d ago",
        pr: { number: 471, state: "open" },
      },
    ],
  },
  {
    id: "fixed",
    title: "Fixed",
    icon: CircleCheck,
    iconClassName: "text-chart-2",
    bugs: [
      {
        id: "b8",
        key: "BUG-194",
        title: "Dark mode chart colors fail contrast check",
        severity: "low",
        environment: "Production",
        area: "Dashboard",
        assignee: marcus,
        comments: 2,
        reported: "6d ago",
        pr: { number: 466, state: "merged" },
      },
      {
        id: "b9",
        key: "BUG-190",
        title: "API rate limit header missing on 429 responses",
        severity: "medium",
        environment: "Production",
        area: "API",
        assignee: daniel,
        comments: 5,
        reported: "1w ago",
        pr: { number: 461, state: "merged" },
      },
    ],
  },
];
