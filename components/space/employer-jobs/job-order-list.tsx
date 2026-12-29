"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { ArrowUpRight, Clock, MapPin } from "lucide-react";
import type { EmployerJobOrder } from "@/lib/employer/data";
import { formatDate, formatPay, humanize } from "@/lib/format";
import { isOpenJobOrder, JOB_TYPES, URGENCIES } from "@/lib/job-orders";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FilterMenu, matchesFilter, type FilterState } from "@/components/space/dropdown-menu-09/filter-menu";
import { JobOrderStatusBar } from "@/components/space/job-orders/status-bar";
import { LinkButton } from "@/components/space/kit/link-button";
import { StatusBadge } from "@/components/space/kit/page";
import { PillTabs, SearchInput } from "@/components/space/kit/toolbar";

type Bucket = "open" | "filled" | "closed" | "all";

function bucketOf(status: string): Bucket {
  if (isOpenJobOrder(status)) return "open";
  return status === "filled" ? "filled" : "closed";
}

/** `careers-page-01` position cards for the employer's job orders. */
export function JobOrderList({ orders }: { orders: EmployerJobOrder[] }) {
  const [bucket, setBucket] = useState<Bucket>("open");
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<FilterState>({});
  const q = query.trim().toLowerCase();
  const shown = orders.filter(
    (o) =>
      (bucket === "all" || bucketOf(o.status) === bucket) &&
      (!q || `${o.title} ${o.location ?? ""}`.toLowerCase().includes(q)) &&
      matchesFilter(filters, "type", o.job_type) &&
      matchesFilter(filters, "urgency", o.urgency),
  );
  const count = (b: Bucket) => (b === "all" ? orders.length : orders.filter((o) => bucketOf(o.status) === b).length);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <SearchInput value={query} onChange={setQuery} label="Search job orders" />
        <FilterMenu
          value={filters}
          onChange={setFilters}
          resultCount={shown.length}
          groups={[
            { id: "type", label: "Job type", options: JOB_TYPES.map((t) => ({ value: t, label: t, count: orders.filter((o) => o.job_type === t).length })) },
            { id: "urgency", label: "Urgency", options: URGENCIES.map((u) => ({ value: u, label: humanize(u), count: orders.filter((o) => o.urgency === u).length })) },
          ]}
        />
      </div>
      <PillTabs
        label="Job order status"
        value={bucket}
        onChange={setBucket}
        items={(["open", "filled", "closed", "all"] as const).map((b) => ({ value: b, label: humanize(b), count: count(b) }))}
      />
      {shown.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {shown.map((o, index) => (
            <motion.div
              key={o.job_order_id}
              initial={{ y: 16, opacity: 0 }}
              whileInView={{ y: 0, opacity: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: Math.min(index, 8) * 0.04, ease: [0.21, 0.47, 0.32, 0.98] }}
            >
              <Card className="h-full bg-card py-0 transition-colors hover:border-foreground/30">
                <CardContent className="flex flex-1 flex-col justify-between gap-5 p-6">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <StatusBadge status={o.status} />
                      {o.urgency === "urgent" && <Badge variant="secondary" className="font-normal">Urgent</Badge>}
                      {o.location && (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="size-3.5" />
                          {o.location}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="size-3.5" />
                        {o.job_type}
                      </span>
                      <span className="text-xs font-medium text-foreground">{formatPay(o.pay_min, o.pay_max, o.pay_period)}</span>
                    </div>
                    <h2 className="text-xl font-medium text-foreground">{o.title}</h2>
                    <p className="text-sm text-muted-foreground">
                      {o.openings_filled} of {o.openings} openings filled · {o.candidates_submitted} submitted
                      {o.start_date ? ` · starts ${formatDate(o.start_date)}` : ""}
                    </p>
                  </div>
                  <JobOrderStatusBar status={o.status} />
                  <div className="grid grid-cols-2 gap-3">
                    <LinkButton href={`/employer/jobs/${o.job_order_id}`} variant="outline" className="h-10 w-full bg-background">
                      View details
                    </LinkButton>
                    {o.candidates_waiting > 0 ? (
                      <LinkButton href={`/employer/candidates?job=${o.job_order_id}`} className="group h-10 w-full">
                        Review {o.candidates_waiting}
                        <ArrowUpRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </LinkButton>
                    ) : (
                      <span className="flex h-10 items-center justify-center rounded-full bg-muted px-3 text-center text-xs text-muted-foreground">No candidates waiting</span>
                    )}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      ) : (
        <Card className="border border-border bg-muted/40 py-12">
          <CardContent className="flex flex-col items-center justify-center gap-3 text-center">
            <p className="text-lg font-medium text-foreground">No matching job orders</p>
            <p className="max-w-md text-sm text-muted-foreground">Try clearing your search or switching status.</p>
            <Button
              type="button"
              variant="outline"
              className="mt-2 cursor-pointer rounded-full"
              onClick={() => {
                setBucket("all");
                setQuery("");
                setFilters({});
              }}
            >
              Reset filters
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
