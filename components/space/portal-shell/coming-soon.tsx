import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { spaceIllustrationUrl } from "@/lib/space-illustrations";

/** Styled placeholder for routes in the nav that are not built yet. */
export function ComingSoon({
  title,
  description,
  backHref,
  backLabel = "Back to home",
}: {
  title: string;
  description: string;
  backHref: string;
  backLabel?: string;
}) {
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center gap-5 rounded-3xl border border-border bg-card/80 px-6 py-12 text-center shadow-xs backdrop-blur lg:mt-16">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={spaceIllustrationUrl.sidebarPromo} alt="" width={80} height={80} className="size-20" />
      <span className="num rounded-full bg-secondary px-3 py-1 text-[11px] tracking-wider text-muted-foreground uppercase">Coming soon</span>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">{title}</h1>
        <p className="text-muted-foreground">{description}</p>
      </div>
      <Link href={backHref} className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/85">
        {backLabel}
        <ArrowRight className="size-4" />
      </Link>
    </section>
  );
}
