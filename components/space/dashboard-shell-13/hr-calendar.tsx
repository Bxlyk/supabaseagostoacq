"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Download, Plus, Search } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { useEntered } from "@/components/space/dashboard-shell-13/use-hr-animations";
import { initialsOf } from "@/components/space/dashboard-shell-13/initials";
import { scheduleStaffInterview } from "@/lib/actions/backoffice";
import { zonedMidnight, zonedParts } from "@/lib/backoffice/time";
import type { ScheduleEvent, SchedulableApplication } from "@/components/space/dashboard-shell-13/types";

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DEFAULT_START_HOUR = 9;
const DEFAULT_END_HOUR = 16;
const ROW = 52; // px per hour
const CARD_SPAN = 2.4; // card width, in day columns

type Day = { name: string; month: string; date: number; year: number; monthNumber: number };
type HREvent = ScheduleEvent & { day: number; startHour: number; endHour: number };

const monthFmt = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

const fmt = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;

/** Hours since business-time midnight, so the grid matches on server and client. */
function hourOf(date: Date) {
  const p = zonedParts(date);
  return p.hour + p.minute / 60;
}

function buildDays(weekStartIso: string): Day[] {
  const start = Date.parse(weekStartIso);
  return WEEKDAY_NAMES.map((name, i) => {
    const p = zonedParts(new Date(start + i * 86_400_000 + 12 * 3_600_000));
    return {
      name,
      date: p.day,
      year: p.year,
      monthNumber: p.month,
      month: monthFmt.format(new Date(Date.UTC(p.year, p.month - 1, 1))),
    };
  });
}

function toEvents(schedule: ScheduleEvent[], weekStartIso: string): HREvent[] {
  const start = Date.parse(weekStartIso);
  return schedule.map((e) => {
    const s = new Date(e.start);
    const day = Math.min(Math.max(Math.floor((s.getTime() - start + 3_600_000) / 86_400_000), 0), 6);
    const startHour = hourOf(s);
    const endHour = Math.max(hourOf(new Date(e.end)), startHour + 0.25);
    return { ...e, day, startHour, endHour };
  });
}

function icsStamp(iso: string) {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function icsEscape(text: string) {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

function downloadIcs(events: HREvent[]) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Agosto ACQ//Hiring schedule//EN",
    ...events.flatMap((e) => [
      "BEGIN:VEVENT",
      `UID:${e.id}@agostoacq`,
      `DTSTAMP:${icsStamp(new Date().toISOString())}`,
      `DTSTART:${icsStamp(e.start)}`,
      `DTEND:${icsStamp(e.end)}`,
      `SUMMARY:${icsEscape(e.title)}`,
      `DESCRIPTION:${icsEscape(e.note)}`,
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ];
  const url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "agosto-hiring-schedule.ics";
  a.click();
  URL.revokeObjectURL(url);
}

const durations = [30, 45, 60];
const FORMATS = [
  { value: "video", label: "Video" },
  { value: "phone", label: "Phone" },
  { value: "onsite", label: "Onsite" },
];

const overlaps = (list: HREvent[], day: number, start: number, end: number) =>
  list.some((e) => e.day === day && start < e.endHour && end > e.startHour);

function AddEventForm({
  events,
  days,
  defaultDay,
  startHour,
  endHour,
  schedulable,
  onDone,
}: {
  events: HREvent[];
  days: Day[];
  defaultDay: number;
  startHour: number;
  endHour: number;
  schedulable: SchedulableApplication[];
  onDone: () => void;
}) {
  const [applicationId, setApplicationId] = useState(schedulable[0]?.applicationId ?? "");
  const [day, setDay] = useState(defaultDay);
  const [duration, setDuration] = useState(30);
  const [format, setFormat] = useState("video");
  const [link, setLink] = useState("");
  const [pending, startTransition] = useTransition();
  const startSlots = Array.from({ length: (endHour - startHour) * 2 }, (_, i) => startHour + i / 2);
  // Only offer start times that fit before the grid ends and don't clash with that day's events
  const freeSlots = startSlots.filter((s) => s + duration / 60 <= endHour && !overlaps(events, day, s, s + duration / 60));
  const [start, setStart] = useState<number | null>(null);
  const chosenStart = start !== null && freeSlots.includes(start) ? start : (freeSlots[0] ?? null);

  if (schedulable.length === 0) {
    return (
      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-medium text-foreground">Schedule an interview</p>
        <p className="text-sm text-muted-foreground">
          No candidates are waiting for an interview. They appear here after an employer says yes.
        </p>
      </div>
    );
  }

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!applicationId || chosenStart === null) return;
    const d = days[day];
    const scheduledAt = new Date(zonedMidnight(d.year, d.monthNumber, d.date).getTime() + chosenStart * 3_600_000);
    startTransition(async () => {
      const result = await scheduleStaffInterview(applicationId, {
        scheduledAt: scheduledAt.toISOString(),
        durationMinutes: duration,
        format,
        locationOrLink: link,
      });
      if (result.ok) {
        toast.success("Interview scheduled");
        onDone();
      } else {
        toast.error("Couldn't schedule that interview", { description: result.error });
      }
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <p className="text-sm font-medium text-foreground">Schedule an interview</p>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="hr-event-candidate">Candidate</Label>
        <NativeSelect id="hr-event-candidate" className="w-full" value={applicationId} onChange={(e) => setApplicationId(e.target.value)}>
          {schedulable.map((s) => (
            <NativeSelectOption key={s.applicationId} value={s.applicationId}>
              {s.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="hr-event-day">Day</Label>
        <NativeSelect id="hr-event-day" className="w-full" value={day} onChange={(e) => setDay(Number(e.target.value))}>
          {days.map((d, i) => (
            <NativeSelectOption key={d.name} value={i}>
              {d.name}, {d.month} {d.date}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="hr-event-start">Start</Label>
          <NativeSelect
            id="hr-event-start"
            className="w-full"
            value={chosenStart ?? ""}
            onChange={(e) => setStart(Number(e.target.value))}
            disabled={freeSlots.length === 0}
          >
            {freeSlots.length === 0 && <NativeSelectOption value="">No free slot</NativeSelectOption>}
            {freeSlots.map((s) => (
              <NativeSelectOption key={s} value={s}>
                {fmt(s)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="hr-event-duration">Duration</Label>
          <NativeSelect id="hr-event-duration" className="w-full" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
            {durations.map((d) => (
              <NativeSelectOption key={d} value={d}>
                {d} min
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="hr-event-format">Format</Label>
          <NativeSelect id="hr-event-format" className="w-full" value={format} onChange={(e) => setFormat(e.target.value)}>
            {FORMATS.map((f) => (
              <NativeSelectOption key={f.value} value={f.value}>
                {f.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="hr-event-link">Link or place</Label>
          <Input id="hr-event-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Optional" />
        </div>
      </div>
      <button
        type="submit"
        disabled={!applicationId || chosenStart === null || pending}
        className="mt-1 flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-zinc-900 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 lg:h-9 dark:bg-white dark:text-zinc-900"
      >
        <Plus size={15} />
        Add to schedule
      </button>
    </form>
  );
}

type HRCalendarProps = {
  weekStart: string;
  todayIndex: number;
  schedule: ScheduleEvent[];
  schedulable: SchedulableApplication[];
};

export default function HRCalendar({ weekStart, todayIndex, schedule, schedulable }: HRCalendarProps) {
  const entered = useEntered();
  const days = useMemo(() => buildDays(weekStart), [weekStart]);
  const events = useMemo(() => toEvents(schedule, weekStart), [schedule, weekStart]);
  const [selectedDay, setSelectedDay] = useState(todayIndex);
  const [adding, setAdding] = useState(false);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  // Current time is read after mount so the server render never mismatches the visitor's clock
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(hourOf(new Date()));
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);

  // Grow the grid when something is scheduled outside the usual 9–4 window
  const startHour = Math.min(DEFAULT_START_HOUR, ...events.map((e) => Math.floor(e.startHour)));
  const endHour = Math.max(DEFAULT_END_HOUR, ...events.map((e) => Math.ceil(e.endHour)));
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);

  const guide = (i: number) => ((i + 0.5) / days.length) * 100;
  const cardWidth = (CARD_SPAN / days.length) * 100;
  // Cards start on their day's line; near the right edge they flip to end on it instead
  const cardLeft = (day: number) => (guide(day) + cardWidth > 100 ? guide(day) - cardWidth : guide(day));

  const isToday = selectedDay === todayIndex;
  const q = query.trim().toLowerCase();
  const dayEvents = events
    .filter((e) => e.day === selectedDay)
    .filter((e) => !q || `${e.title} ${e.note}`.toLowerCase().includes(q))
    .sort((a, b) => a.startHour - b.startHour);
  const nextId = isToday && now !== null ? dayEvents.find((e) => e.startHour >= now)?.id : undefined;
  const isPast = (e: HREvent) => e.day < todayIndex || (e.day === todayIndex && now !== null && e.endHour <= now);

  const selected = days[selectedDay];
  const nextEvent = dayEvents.find((e) => e.id === nextId);

  return (
    <Card className="flex h-full flex-col gap-4 rounded-3xl p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-base font-medium text-foreground">Hiring schedule</p>
          <p className="text-xs text-muted-foreground">
            {selected.name}, {selected.month} {selected.date} · {dayEvents.length} {dayEvents.length === 1 ? "event" : "events"}
            {nextEvent && ` · next up at ${fmt(nextEvent.startHour)}`}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {searching && (
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter events"
              aria-label="Filter events"
              className="h-11 w-36 rounded-full lg:h-8"
              autoFocus
            />
          )}
          <button
            type="button"
            onClick={() => {
              setSearching((s) => !s);
              setQuery("");
            }}
            aria-pressed={searching}
            className="flex size-11 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground lg:size-8"
            aria-label="Search"
          >
            <Search size={16} />
          </button>
          <Popover open={adding} onOpenChange={setAdding}>
            <PopoverTrigger
              className="flex size-11 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground lg:size-8"
              aria-label="Schedule an interview"
            >
              <Plus size={16} />
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 p-4">
              {/* Remount per open so the form starts fresh on the selected day */}
              {adding && (
                <AddEventForm
                  key={selectedDay}
                  events={events}
                  days={days}
                  defaultDay={selectedDay}
                  startHour={startHour}
                  endHour={endHour}
                  schedulable={schedulable}
                  onDone={() => setAdding(false)}
                />
              )}
            </PopoverContent>
          </Popover>
          <button
            type="button"
            onClick={() => downloadIcs(events)}
            disabled={events.length === 0}
            className="flex size-11 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 lg:size-8"
            aria-label="Export week to calendar"
          >
            <Download size={16} />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[560px]">
          {/* Day header — click a day to see its schedule */}
          <div className="flex pl-14">
            {days.map((d, i) => {
              const count = events.filter((e) => e.day === i).length;
              return (
                <div key={d.name} className="flex flex-1 justify-center">
                  <button
                    type="button"
                    onClick={() => setSelectedDay(i)}
                    aria-pressed={i === selectedDay}
                    aria-label={`${d.name}, ${d.month} ${d.date}, ${count} events`}
                    className={cn(
                      "relative flex w-12 cursor-pointer flex-col items-center rounded-xl py-1.5 transition-colors",
                      i === selectedDay ? "bg-(--hr-accent) text-zinc-900" : "hover:bg-muted"
                    )}
                  >
                    <span className={cn("text-sm font-medium", i !== selectedDay && "text-foreground")}>{d.name}</span>
                    <span className={cn("text-xs", i === selectedDay ? "text-zinc-600" : "text-muted-foreground")}>
                      {d.date}
                    </span>
                    {/* One dot per day that has something scheduled */}
                    <span
                      className={cn(
                        "absolute -bottom-2.5 size-1 rounded-full",
                        count > 0 ? "bg-foreground/50" : "bg-transparent"
                      )}
                    />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Time grid */}
          <div className="relative mt-4 flex" style={{ height: hours.length * ROW }}>
            <div className="w-14 shrink-0">
              {hours.map((h) => (
                <div key={h} className="text-xs text-muted-foreground" style={{ height: ROW }}>
                  {String(h).padStart(2, "0")}:00
                </div>
              ))}
            </div>

            <div className="relative flex-1">
              {/* Column guides — the selected day's line is emphasised */}
              {days.map((d, i) => (
                <span
                  key={d.name}
                  className={cn(
                    "absolute top-0 bottom-0 origin-top border-l border-dashed",
                    i === selectedDay
                      ? cn(
                          "border-foreground/60 transition-transform duration-1000 ease-out motion-reduce:transition-none",
                          entered ? "scale-y-100" : "scale-y-0"
                        )
                      : "border-border"
                  )}
                  style={{ left: `${guide(i)}%` }}
                />
              ))}

              {/* Now marker, only on today and only inside the grid */}
              {isToday && now !== null && now >= startHour && now <= endHour && (
                <span
                  className={cn(
                    "absolute z-10 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-500 ring-4 ring-rose-500/20 transition-opacity duration-500 motion-reduce:transition-none",
                    entered ? "opacity-100" : "opacity-0"
                  )}
                  style={{ left: `${guide(todayIndex)}%`, top: (now - startHour) * ROW, transitionDelay: "900ms" }}
                  title={`Now · ${fmt(now)}`}
                />
              )}

              {/* Keyed by day so the cards replay their entrance when the day changes */}
              <div key={selectedDay}>
                {dayEvents.length === 0 && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center">
                    <p className="text-sm text-muted-foreground">
                      {q ? "No events match that filter" : `Nothing scheduled for ${selected.name}`}
                    </p>
                    {!q && (
                      <button
                        type="button"
                        onClick={() => setAdding(true)}
                        className="flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                      >
                        <Plus size={13} />
                        Schedule interview
                      </button>
                    )}
                  </div>
                )}

                {dayEvents.map((e, i) => {
                  const isNext = e.id === nextId;
                  const past = !isNext && isPast(e);
                  return (
                    <div key={e.id}>
                      {/* Anchor dot on the event's day line */}
                      <span
                        className="absolute z-10 size-2 -translate-x-1/2 rounded-full bg-foreground"
                        style={{ left: `${guide(e.day)}%`, top: (e.startHour - startHour) * ROW - 4 }}
                      />
                      <div
                        className={cn(
                          "absolute flex items-center justify-between gap-3 rounded-xl px-3 py-2 animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500 motion-reduce:animate-none",
                          isNext ? "bg-(--hr-accent) text-zinc-900" : "border border-border bg-muted text-foreground",
                          past && "opacity-60"
                        )}
                        style={{
                          left: `${cardLeft(e.day)}%`,
                          width: `${cardWidth}%`,
                          top: (e.startHour - startHour) * ROW,
                          height: (e.endHour - e.startHour) * ROW,
                          animationDelay: `${150 + i * 120}ms`,
                        }}
                      >
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 wrap-break-word text-xs font-semibold">
                            {isNext && <span className="rounded-full bg-zinc-900 px-1.5 text-[9px] font-semibold uppercase leading-4 text-white">Next</span>}
                            {e.title}
                          </p>
                          <p className={cn("wrap-break-word text-[11px]", isNext ? "text-zinc-600" : "text-muted-foreground")}>
                            {fmt(e.startHour)} – {fmt(e.endHour)}
                            {e.note && ` · ${e.note}`}
                          </p>
                        </div>
                        {e.people.length > 0 && (
                          <div className="flex shrink-0 -space-x-2">
                            {e.people.slice(0, 5).map((p) => (
                              <span
                                key={p}
                                title={p}
                                className={cn(
                                  "flex size-[22px] items-center justify-center rounded-full bg-background text-[9px] font-semibold text-foreground ring-2",
                                  isNext ? "ring-(--hr-accent)" : "ring-muted"
                                )}
                              >
                                {initialsOf(p)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
