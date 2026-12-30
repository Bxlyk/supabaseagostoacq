import Link from "next/link";
import type { SpaceArt } from "@/lib/space-illustrations";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Art } from "@/components/space/kit/art";

const PALETTE = [
  { bg: "bg-blue-500/10", text: "text-blue-600" },
  { bg: "bg-orange-400/10", text: "text-orange-600" },
  { bg: "bg-teal-400/10", text: "text-teal-700" },
  { bg: "bg-red-500/10", text: "text-red-600" },
  { bg: "bg-amber-300/15", text: "text-amber-700" },
  { bg: "bg-sky-400/10", text: "text-sky-700" },
];

export type StatCard = { title: string; value: string | number; art: SpaceArt; href?: string; hint?: string };

/** Promoted `statistics-06`: colorful KPI cards. */
export function StatCards({ items, className }: { items: StatCard[]; className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4 xl:grid-cols-6", className)}>
      {items.map((item, i) => {
        const tone = PALETTE[i % PALETTE.length];
        const card = (
          <Card className={cn("h-full w-full rounded-3xl py-3 shadow-none ring-0 transition-shadow duration-300 hover:shadow-md sm:py-5", tone.bg)}>
            <CardContent className="px-3">
              <div className="flex flex-col items-center justify-center gap-1.5 text-center sm:gap-3">
                <Art name={item.art} width={48} height={48} className="size-8 sm:size-12" />
                <div className={cn("flex min-w-0 flex-col items-center gap-1", tone.text)}>
                  <p className="text-sm font-semibold wrap-break-word">{item.title}</p>
                  <p className="num text-lg font-bold tracking-tight whitespace-nowrap sm:text-xl">{item.value}</p>
                  {item.hint && <p className="text-xs text-muted-foreground">{item.hint}</p>}
                </div>
              </div>
            </CardContent>
          </Card>
        );
        return item.href ? (
          <Link key={item.title} href={item.href} className="min-h-11 rounded-3xl">
            {card}
          </Link>
        ) : (
          <div key={item.title}>{card}</div>
        );
      })}
    </div>
  );
}
