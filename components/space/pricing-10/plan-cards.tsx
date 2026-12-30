"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

export type PlanCard = { name: string; price: string; period?: string; description: string; features: string[]; current?: boolean; highlight?: string; action: ReactNode };

/** Promoted `pricing-10`: plan cards with feature checklists. */
export function PlanCards({ plans }: { plans: PlanCard[] }) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
      {plans.map((plan, index) => (
        <motion.article
          key={plan.name}
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: index * 0.1, duration: 0.5 }}
          className={cn("relative flex flex-col gap-6 rounded-2xl border bg-background p-6 duration-300", plan.highlight ? "border-2 border-mint shadow-lg" : "border-border")}
        >
          {plan.highlight && <Badge className="absolute -top-3 left-6 bg-mint text-mint-foreground">{plan.highlight}</Badge>}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-2xl font-semibold text-foreground">{plan.name}</h3>
              {plan.current && <Badge variant="secondary">Current plan</Badge>}
            </div>
            <div className="flex flex-wrap items-baseline gap-1">
              <span className="font-heading text-4xl font-medium tracking-tight text-foreground">{plan.price}</span>
              {plan.period && <span className="text-muted-foreground">/ {plan.period}</span>}
            </div>
            <p className="leading-relaxed text-muted-foreground">{plan.description}</p>
          </div>
          <Separator />
          <ul className="flex grow flex-col gap-3">
            {plan.features.map((f) => (
              <li key={f} className="flex items-start gap-3 text-muted-foreground">
                <Check className={cn("mt-0.5 size-5 shrink-0", plan.highlight && "text-mint-ink")} />
                <span className="text-sm tracking-tight">{f}</span>
              </li>
            ))}
          </ul>
          {plan.action}
        </motion.article>
      ))}
    </div>
  );
}
