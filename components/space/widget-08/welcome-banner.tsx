import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Art } from "@/components/space/kit/art";

/** Promoted `widget-08`: welcome banner with a KPI strip and art. */
export function WelcomeBanner({
  title,
  description,
  stats,
  action,
  className,
}: {
  title: string;
  description: string;
  stats: { value: string | number; label: string }[];
  action?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("relative w-full overflow-hidden rounded-3xl bg-ink py-6 text-white ring-0", className)}>
      <CardContent className="h-full px-6">
        <div className="relative z-10 flex w-full flex-col items-center gap-5 sm:w-3/5 sm:items-start">
          <div className="text-center sm:text-left">
            <p className="font-heading text-xl font-semibold text-white md:text-2xl">{title}</p>
            <p className="text-sm text-white/80">{description}</p>
          </div>
          <div className="flex w-fit justify-between rounded-2xl bg-white/10">
            {stats.map((s, i) => (
              <div key={s.label} className={cn("px-4 py-3 text-center", i > 0 && "border-s border-white/20")}>
                <p className="num text-lg font-bold text-white">{s.value}</p>
                <small className="block text-xs font-normal text-white/80">{s.label}</small>
              </div>
            ))}
          </div>
          {action}
        </div>
        <Art name="welcome" width={250} height={173} className="absolute right-5 bottom-0 hidden sm:block" />
      </CardContent>
    </Card>
  );
}
