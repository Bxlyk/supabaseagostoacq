"use client";

import { useRef, type ReactNode } from "react";
import Link from "next/link";
import { motion, useInView } from "motion/react";
import type { SpaceArt } from "@/lib/space-illustrations";
import { cn } from "@/lib/utils";
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Art } from "@/components/space/kit/art";
import { LinkButton } from "@/components/space/kit/link-button";

const TINTS = ["bg-blue-500/10", "bg-teal-400/10", "bg-amber-300/15", "bg-sky-400/10", "bg-red-500/10"];

export type ListWidgetItem = { id: string; title: string; description: string; art: SpaceArt; trailing?: ReactNode; href?: string };

/** Promoted `widget-13`: animated list with tinted icon chips. */
export function ListWidget({
  title,
  items,
  empty,
  action,
  footer,
  className,
}: {
  title: string;
  items: ListWidgetItem[];
  empty: string;
  action?: ReactNode;
  footer?: { href: string; label: string };
  className?: string;
}) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true });
  return (
    <Card ref={ref} className={cn("w-full py-6", className)}>
      <div className="flex h-full flex-col justify-between gap-6">
        <div className="flex flex-col gap-6">
          <CardHeader className="px-6">
            <CardTitle className="text-lg font-semibold">{title}</CardTitle>
            {action && <CardAction>{action}</CardAction>}
          </CardHeader>
          <CardContent className="flex flex-col gap-5 px-6">
            {items.length === 0 && <p className="text-sm text-muted-foreground">{empty}</p>}
            {items.map((item, index) => {
              const body = (
                <>
                  <div className="flex min-w-0 items-center gap-3">
                    <div className={cn(TINTS[index % TINTS.length], "flex size-11 shrink-0 items-center justify-center rounded-md")}>
                      <Art name={item.art} width={24} height={24} className="size-6" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold">{item.title}</p>
                      <p className="truncate text-sm text-muted-foreground">{item.description}</p>
                    </div>
                  </div>
                  {item.trailing && <div className="shrink-0 text-sm font-semibold">{item.trailing}</div>}
                </>
              );
              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={isInView ? { opacity: 1, y: 0 } : {}}
                  transition={{ duration: 0.4, delay: Math.min(index, 6) * 0.08 }}
                >
                  {item.href ? (
                    <Link href={item.href} className="flex items-center justify-between gap-3 hover:opacity-80">
                      {body}
                    </Link>
                  ) : (
                    <div className="flex items-center justify-between gap-3">{body}</div>
                  )}
                </motion.div>
              );
            })}
          </CardContent>
        </div>
        {footer && (
          <CardFooter className="border-0 bg-card px-6 pt-0 pb-6">
            <LinkButton href={footer.href} className="h-auto w-full py-2">
              {footer.label}
            </LinkButton>
          </CardFooter>
        )}
      </div>
    </Card>
  );
}
