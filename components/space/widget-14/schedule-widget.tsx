"use client";

import type { ReactNode } from "react";
import { Briefcase, CalendarClock, MapPin, Phone, Video } from "lucide-react";
import { formatDateTime, humanize, safeHttpUrl } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LinkButton } from "@/components/space/kit/link-button";

export type ScheduleEvent = {
  id: string;
  code: string;
  title: string;
  format: string;
  at: string;
  minutes: number;
  place: string | null;
  status: string;
};

const FORMATS: Record<string, { icon: typeof Video; bg: string; fg: string }> = {
  video: { icon: Video, bg: "bg-blue-500/10", fg: "text-blue-500" },
  phone: { icon: Phone, bg: "bg-sky-400/10", fg: "text-sky-500" },
  onsite: { icon: MapPin, bg: "bg-amber-300/15", fg: "text-amber-600" },
};

function Row({ icon: Icon, label, value }: { icon: typeof Video; label: string; value: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex shrink-0 items-center justify-center rounded-xl border border-input p-3">
        <Icon width={16} height={16} />
      </div>
      <div className="flex min-w-0 flex-col">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className="text-sm font-semibold wrap-break-word">{value}</span>
      </div>
    </div>
  );
}

/** Promoted `widget-14`: upcoming schedule with tabs. */
export function ScheduleWidget({
  title,
  description,
  upcoming,
  past,
  moreHref,
  className,
}: {
  title: string;
  description: string;
  upcoming: ScheduleEvent[];
  past: ScheduleEvent[];
  moreHref?: string;
  className?: string;
}) {
  const tabs = [
    { value: "upcoming", label: "Upcoming", events: upcoming },
    { value: "past", label: "Past", events: past },
  ];
  return (
    <Card className={cn("gap-6 py-6", className)}>
      <CardHeader className="px-6">
        <div>
          <CardTitle className="text-lg">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        {moreHref && (
          <CardAction>
            <LinkButton href={moreHref} variant="outline" size="sm">
              All
            </LinkButton>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="px-6">
        <Tabs defaultValue="upcoming">
          <TabsList className="h-auto! w-full">
            {tabs.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value} className="h-auto text-base font-medium">
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {tabs.map((tab) => (
            <TabsContent key={tab.value} value={tab.value} className="space-y-6 pt-4">
              {tab.events.length === 0 && <p className="text-sm text-muted-foreground">No {tab.label.toLowerCase()} interviews.</p>}
              {tab.events.map((event) => {
                const f = FORMATS[event.format] ?? FORMATS.video;
                const link = safeHttpUrl(event.place);
                return (
                  <div key={event.id} className="flex flex-col gap-2 border-b pb-4 last:border-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className={cn("flex shrink-0 items-center justify-center rounded-xl p-3", f.bg)}>
                          <f.icon width={16} height={16} className={f.fg} />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm text-muted-foreground">{humanize(event.format)} interview</span>
                          <span className="num text-sm font-semibold">{event.code}</span>
                        </div>
                      </div>
                      <Badge className="bg-teal-400/10 text-muted-foreground">{humanize(event.status)}</Badge>
                    </div>
                    <Row icon={Briefcase} label="Role" value={event.title} />
                    <Row icon={CalendarClock} label={`${event.minutes} minutes`} value={formatDateTime(event.at)} />
                    {event.place && (
                      <Row
                        icon={MapPin}
                        label="Where"
                        value={
                          link ? (
                            <a href={link} target="_blank" rel="noreferrer" className="text-brand underline-offset-2 hover:underline">
                              Join interview
                            </a>
                          ) : (
                            event.place
                          )
                        }
                      />
                    )}
                  </div>
                );
              })}
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  );
}
