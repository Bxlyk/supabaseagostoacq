"use client";

import { useState } from "react";
import { PlusIcon } from "lucide-react";
import { zonedDateKey } from "@/lib/backoffice/time";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardFooter } from "@/components/ui/card";

const colorMap = {
  blue: { dot: "bg-blue-500", bg: "bg-blue-500/10", time: "text-blue-600" },
  teal: { dot: "bg-teal-400", bg: "bg-teal-400/10", time: "text-teal-700" },
  orange: { dot: "bg-orange-400", bg: "bg-orange-400/10", time: "text-orange-700" },
} as const;

export type CalendarEvent = { id: string; title: string; start: string; minutes: number; color: keyof typeof colorMap };

const toLocal = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Favorite Space `calendar-08`: month calendar with the selected day's events (Central time). */
export function EventCalendar({
  events,
  initialDay,
  onAdd,
  onSelectEvent,
  className,
}: {
  events: CalendarEvent[];
  initialDay: string;
  onAdd?: (day: string) => void;
  onSelectEvent?: (id: string) => void;
  className?: string;
}) {
  const [day, setDay] = useState(initialDay);
  const date = toLocal(day);
  const keyed = events.map((e) => ({ ...e, key: zonedDateKey(new Date(e.start)) }));
  const busy = [...new Set(keyed.map((e) => e.key))].map(toLocal);
  const todays = keyed.filter((e) => e.key === day).sort((a, b) => a.start.localeCompare(b.start));

  return (
    <Card className={cn("min-w-2xs pt-4", className)}>
      <CardContent className="px-4">
        <Calendar
          mode="single"
          selected={date}
          defaultMonth={date}
          onSelect={(d) => d && setDay(keyOf(d))}
          className="w-full bg-transparent p-0"
          modifiers={{ busy }}
          modifiersClassNames={{ busy: "font-bold underline decoration-mint decoration-2 underline-offset-4" }}
          required
        />
      </CardContent>
      <CardFooter className="flex flex-col items-start gap-3 border-t bg-card pb-4">
        <div className="flex w-full items-center justify-between px-1">
          <div className="text-sm font-medium">{date.toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" })}</div>
          {onAdd && (
            <Button variant="ghost" size="icon" className="size-11 cursor-pointer lg:size-8" title="Add interview" aria-label="Add interview" onClick={() => onAdd(day)}>
              <PlusIcon />
              <span className="sr-only">Add interview</span>
            </Button>
          )}
        </div>
        <div className="flex w-full flex-col gap-2">
          {todays.length === 0 && <p className="px-1 text-sm text-muted-foreground">Nothing scheduled.</p>}
          {todays.map((event) => {
            const c = colorMap[event.color];
            const end = new Date(new Date(event.start).getTime() + event.minutes * 60_000).toISOString();
            const body = (
              <>
                <span className={`size-1.5 shrink-0 rounded-full ${c.dot}`} />
                <span className="min-w-0 flex-1 wrap-break-word text-left text-sm font-medium">{event.title}</span>
                <span className={`num shrink-0 text-xs font-medium ${c.time}`}>
                  {formatTime(event.start)} – {formatTime(end)}
                </span>
              </>
            );
            const cls = `flex min-h-11 items-center gap-3 rounded-2xl px-3 py-2 transition-opacity hover:opacity-80 ${c.bg}`;
            return onSelectEvent ? (
              <button key={event.id} type="button" className={cn(cls, "cursor-pointer")} onClick={() => onSelectEvent(event.id)}>
                {body}
              </button>
            ) : (
              <div key={event.id} className={cls}>
                {body}
              </div>
            );
          })}
        </div>
      </CardFooter>
    </Card>
  );
}
