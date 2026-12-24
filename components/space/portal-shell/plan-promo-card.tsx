import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Sidebar promo card, promoted from Space `sidebar-01` (secondary card, title, muted line, pill button).
 * Usage counts ("5/5 used") wait for the `ai_usage` table.
 */
export function PlanPromoCard({
  label,
  title,
  body,
  cta,
  href,
  className,
}: {
  label: string;
  title: string;
  body: string;
  cta: string;
  href: string;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-3 rounded-3xl border border-border bg-linear-to-br from-secondary to-[#eef3fc] p-4", className)}>
      <span className="num text-[10px] tracking-wider text-muted-foreground uppercase">{label}</span>
      <div className="flex flex-col gap-1">
        <p className="font-heading text-base leading-tight font-semibold text-card-foreground">{title}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">{body}</p>
      </div>
      <Link
        href={href}
        className="flex h-10 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/85"
      >
        {cta}
      </Link>
    </div>
  );
}
