import { BookOpen, ClipboardCheck, Mail, Mic, Users, type LucideIcon } from "lucide-react";

export type SeekerTool = { href: string; label: string; body: string; icon: LucideIcon };

/** Tools reachable from the Practice hub. */
export const PRACTICE_TOOLS: SeekerTool[] = [
  { href: "/app/practice", label: "Mock interview", body: "Practice with scored feedback", icon: Mic },
  { href: "/app/assessments", label: "Assessments", body: "Skills and thinking tests", icon: ClipboardCheck },
  { href: "/app/cover-letters", label: "Cover letters", body: "Draft a letter for any job", icon: Mail },
  { href: "/app/networking", label: "Networking", body: "Contacts and outreach", icon: Users },
  { href: "/app/learning", label: "Learning hub", body: "Lessons, guides and templates", icon: BookOpen },
];
