"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  GitMerge,
  GitPullRequest,
  GitPullRequestDraft,
  MessageSquare,
} from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { SEVERITIES } from "@/components/shadcn-space/blocks/kanban-application-03/data";
import type {
  Bug,
  PrState,
} from "@/components/shadcn-space/blocks/kanban-application-03/types";

const PR_STYLE: Record<
  PrState,
  { icon: typeof GitPullRequest; label: string; className: string }
> = {
  draft: {
    icon: GitPullRequestDraft,
    label: "Draft",
    className: "text-muted-foreground",
  },
  open: { icon: GitPullRequest, label: "Open", className: "text-chart-2" },
  merged: { icon: GitMerge, label: "Merged", className: "text-chart-5" },
};

export function BugCardContent({ bug }: { bug: Bug }) {
  const severity = SEVERITIES.find((s) => s.id === bug.severity)!;
  const pr = bug.pr ? PR_STYLE[bug.pr.state] : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-muted-foreground font-mono text-xs">
          {bug.key}
        </span>
        <Badge variant="outline" className={cn("gap-1.5", severity.className)}>
          <span
            className={cn("size-1.5 rounded-full", severity.dotClassName)}
          />
          {severity.label}
        </Badge>
      </div>
      <p className="text-sm leading-snug font-medium">{bug.title}</p>
      <div className="flex flex-wrap gap-1.5">
        <Badge variant="secondary" className="font-normal">
          {bug.area}
        </Badge>
        <Badge
          variant="outline"
          className={cn(
            "font-normal",
            bug.environment === "Production" &&
              "border-destructive/30 text-destructive",
          )}
        >
          {bug.environment}
        </Badge>
      </div>
      <div className="flex items-center justify-between gap-2 border-t pt-2.5">
        <div className="text-muted-foreground flex items-center gap-3 text-xs">
          {pr && bug.pr ? (
            <span
              className={cn(
                "flex items-center gap-1 font-medium",
                pr.className,
              )}
              title={`Pull request #${bug.pr.number} · ${pr.label}`}
            >
              <pr.icon className="size-3.5" />#{bug.pr.number}
            </span>
          ) : (
            <span>No PR</span>
          )}
          <span
            className="flex items-center gap-1"
            title={`${bug.comments} comments`}
          >
            <MessageSquare className="size-3.5" />
            {bug.comments}
          </span>
          <span>{bug.reported}</span>
        </div>
        <Avatar className="size-6" title={bug.assignee.name}>
          <AvatarImage src={bug.assignee.image} alt={bug.assignee.name} />
          <AvatarFallback className="text-[10px]">
            {bug.assignee.initials}
          </AvatarFallback>
        </Avatar>
      </div>
    </div>
  );
}

const BugCard = ({ bug }: { bug: Bug }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: bug.id });

  return (
    <Card
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      aria-label={`${bug.key}: ${bug.title}`}
      className={cn(
        "w-full cursor-grab gap-0 p-3 shadow-xs active:cursor-grabbing",
        bug.severity === "critical" && "border-l-2 border-l-destructive",
        isDragging && "opacity-40",
      )}
    >
      <BugCardContent bug={bug} />
    </Card>
  );
};

export default BugCard;
