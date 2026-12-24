import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Page title block for seeker and employer screens: optional eyebrow, big Bricolage title,
 * muted line, actions on the right. Leaves room for the desktop bell in the top-right corner.
 */
export function PortalPageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-6 flex flex-col gap-4 lg:mb-8 lg:flex-row lg:items-end lg:justify-between lg:pr-16", className)}>
      <div className="flex flex-col gap-1.5">
        {eyebrow && <div className="text-sm text-muted-foreground">{eyebrow}</div>}
        <h1 className="text-[2.5rem] leading-[1.05] font-semibold tracking-tight lg:text-[2rem]">{title}</h1>
        {description && <p className="text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
