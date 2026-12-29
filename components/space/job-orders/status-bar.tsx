import { humanize } from "@/lib/format";
import { JOB_ORDER_STAGES } from "@/lib/job-orders";
import { cn } from "@/lib/utils";

/** Received → Sourcing → Interviewing → Filled. */
export function JobOrderStatusBar({ status }: { status: string | null }) {
  const index = JOB_ORDER_STAGES.findIndex((s) => s === status);
  if (index < 0) return <p className="text-xs text-muted-foreground">This job order is {humanize(status).toLowerCase()}.</p>;
  return (
    <ol aria-label="Job order progress" className="grid grid-cols-4 gap-1.5">
      {JOB_ORDER_STAGES.map((stage, i) => (
        <li key={stage} aria-current={i === index ? "step" : undefined} className="flex min-w-0 flex-col gap-1.5">
          <span className={cn("h-1.5 rounded-full", i <= index ? "bg-mint" : "bg-muted")} />
          <span className={cn("truncate text-[11px]", i === index ? "font-semibold text-foreground" : "text-muted-foreground")}>{humanize(stage)}</span>
        </li>
      ))}
    </ol>
  );
}
