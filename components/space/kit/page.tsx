import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, CircleAlert, Sparkles, type LucideIcon } from "lucide-react";
import { humanize } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

/** Page heading shared by portal and back-office screens. Leaves room for the portal bell on desktop. */
export function PageHeading({
  title,
  description,
  eyebrow,
  back,
  actions,
  portal = true,
  className,
  backClassName,
}: {
  title: string;
  description?: ReactNode;
  eyebrow?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
  portal?: boolean;
  className?: string;
  backClassName?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-3", portal && "lg:pr-16", className)}>
      {back && (
        <Link href={back.href} className={cn("flex min-h-11 w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground", backClassName)}>
          <ArrowLeft className="size-4" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          {eyebrow && <div className="text-sm text-muted-foreground">{eyebrow}</div>}
          <h1 className={cn("font-semibold wrap-break-word", portal ? "text-3xl md:text-4xl" : "text-2xl md:text-3xl")}>{title}</h1>
          {description && <p className="max-w-2xl text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function LoadError({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
      <CircleAlert className="size-4 shrink-0" />
      {message}
    </p>
  );
}

export function Panel({
  title,
  eyebrow,
  action,
  children,
  className,
}: {
  title?: ReactNode;
  eyebrow?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-4 rounded-3xl border border-border bg-card p-5", className)}>
      {(title || eyebrow || action) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col gap-1">
            {eyebrow && <p className="num text-[11px] tracking-widest text-muted-foreground uppercase">{eyebrow}</p>}
            {title && <h2 className="text-lg font-semibold">{title}</h2>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function IconChip({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-2xl bg-mint/10 text-mint-ink", className)}>
      <Icon className="size-5" strokeWidth={1.75} />
    </span>
  );
}

const TONES: Record<string, string> = {
  good: "border-mint/30 bg-mint/10 text-[#04855f]",
  warn: "border-chart-3/40 bg-chart-3/10 text-[#9a6200]",
  bad: "border-destructive/30 bg-destructive/10 text-destructive",
  info: "border-brand/20 bg-brand/10 text-brand",
  muted: "border-border bg-muted text-muted-foreground",
};

const STATUS_TONE: Record<string, keyof typeof TONES> = {
  completed: "good", scored: "good", paid: "good", approved: "good", filled: "good", hired: "good", yes: "good", done: "good",
  active: "good", started: "good", converted: "good", did_not_start: "bad", left_during_guarantee: "bad", sent: "info", replied: "good", referred: "good", meeting: "good", offer: "good", published: "good",
  in_progress: "info", sourcing: "info", interviewing: "info", interview: "info", scheduled: "info", reviewing: "info", contacted: "info",
  submitted: "warn", received: "warn", pending: "warn", applied: "warn", requested: "warn", to_contact: "warn", urgent: "bad", high: "warn",
  rejected: "bad", declined: "bad", no: "bad", overdue: "bad", no_show: "bad",
  draft: "muted", cancelled: "muted", closed: "muted", withdrawn: "muted", billed: "muted", invoiced: "muted",
};

export function StatusBadge({ status, label, tone }: { status: string | null | undefined; label?: string; tone?: keyof typeof TONES }) {
  const key = tone ?? STATUS_TONE[status ?? ""] ?? "muted";
  return (
    <Badge variant="outline" className={cn("rounded-full", TONES[key])}>
      {label ?? humanize(status)}
    </Badge>
  );
}

export function AiNote({ children }: { children?: ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-xs text-muted-foreground">
      <Sparkles className="mt-0.5 size-3.5 shrink-0" />
      <span>{children ?? "Draft AI: this uses the placeholder model for now, so review it before you rely on it."}</span>
    </p>
  );
}

export function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium wrap-break-word">{children}</dd>
    </div>
  );
}

export function SubNav({ items, current }: { items: { href: string; label: string }[]; current: string }) {
  return (
    <nav aria-label="Section" className="flex flex-wrap gap-2">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.href === current ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
            item.href === current ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground hover:text-foreground",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
