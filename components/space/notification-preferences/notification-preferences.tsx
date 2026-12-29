"use client";

import { useState } from "react";
import { setNotificationPreferences } from "@/lib/actions/messages";
import { useAction } from "@/components/space/kit/actions";
import { Panel } from "@/components/space/kit/page";
import { ToggleRow } from "@/components/space/user-profile-02/shared";

export type PreferenceEvent = { event: string; title: string; description: string };

/** `user-profile-02` notification toggles, saved to `notification_preferences`. */
export function NotificationPreferences({ events, muted, email }: { events: PreferenceEvent[]; muted: string[]; email: string[] }) {
  const { pending, run } = useAction();
  const [off, setOff] = useState(muted);
  const toggle = (event: string, on: boolean) => {
    const previous = off;
    const next = on ? off.filter((e) => e !== event) : [...off, event];
    setOff(next);
    run(async () => {
      const result = await setNotificationPreferences({ muted: next, email });
      if (!result.ok) setOff(previous);
      return result;
    });
  };
  return (
    <Panel title="Notifications" eyebrow="Preferences">
      <div className="flex flex-col gap-4">
        {events.map((e) => (
          <ToggleRow key={e.event} title={e.title} description={e.description} checked={!off.includes(e.event)} disabled={pending} onCheckedChange={(on) => toggle(e.event, on)} />
        ))}
      </div>
    </Panel>
  );
}
