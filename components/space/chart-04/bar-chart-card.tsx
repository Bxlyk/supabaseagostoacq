"use client";

import { BarChart3 } from "lucide-react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";

export type BarPoint = { name: string; value: number };

/** Promoted `chart-04`: rounded bar chart with the peak highlighted. */
export function BarChartCard({ title, total, badge, caption, unit, data, className }: { title: string; total: string; badge?: string; caption: string; unit: string; data: BarPoint[]; className?: string }) {
  const peak = data.reduce((best, d, i) => (d.value > (data[best]?.value ?? -Infinity) ? i : best), 0);
  const tip = ({ active, payload, label }: TooltipContentProps) =>
    active && payload?.length ? (
      <div className="rounded-lg bg-[#1f2937] px-3 py-2 text-white shadow-lg">
        <p className="mb-1 text-sm font-semibold">{label}</p>
        <div className="flex items-center gap-2 text-sm">
          <span className="h-2 w-2 rounded-full bg-blue-500" />
          <span className="text-muted/80">{unit}:</span>
          <span className="font-semibold text-white">{payload[0].value}</span>
        </div>
      </div>
    ) : null;
  return (
    <Card className={cn("min-w-0", className)}>
      <CardHeader className="gap-6">
        <CardTitle className="text-lg font-medium">{title}</CardTitle>
        <div className="flex items-center gap-3">
          <div className="rounded-full p-4 outline outline-border">
            <BarChart3 width={16} height={16} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-2xl font-medium text-card-foreground">{total}</p>
              {badge && <Badge className="h-auto bg-orange-400/10 px-2 py-0.5 text-muted-foreground">{badge}</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">{caption}</p>
          </div>
        </div>
      </CardHeader>
      <div className="px-4">
        {data.length === 0 ? (
          <p className="flex h-40 items-center justify-center text-sm text-muted-foreground">No data in this range.</p>
        ) : (
          <ResponsiveContainer width="100%" height={241}>
            <BarChart data={data} barSize={28} barGap={0} barCategoryGap="40%" margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 400 }} tickMargin={8} />
              <YAxis hide />
              <Tooltip cursor={{ fill: "transparent" }} content={tip} />
              <Bar dataKey="value" radius={[40, 40, 40, 40]}>
                {data.map((d, i) => (
                  <Cell key={d.name} fillOpacity={i === peak ? 1 : 0.25} fill="var(--color-blue-500)" />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  );
}
