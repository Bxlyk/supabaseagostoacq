"use client";

import { useState } from "react";
import { toast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  SectionHeader,
  TabFooter,
  ToggleRow,
} from "@/components/space/user-profile-01/shared";

const channels = [
  {
    label: "Email",
    hint: "Grouped into one message instead of one per update.",
    defaultValue: "daily-digest",
    options: [
      { value: "every-update", label: "Every update" },
      { value: "daily-digest", label: "One digest a day" },
      { value: "off", label: "Off" },
    ],
  },
  {
    label: "Digest time",
    hint: "Sent in your time zone, UTC+1 (BST).",
    defaultValue: "08:00",
    options: [
      { value: "07:00", label: "07:00" },
      { value: "08:00", label: "08:00" },
      { value: "09:00", label: "09:00" },
    ],
  },
  {
    label: "Desktop",
    hint: undefined,
    defaultValue: "messages-invites",
    options: [
      { value: "messages-invites", label: "Messages and interview invites" },
      { value: "all", label: "All updates" },
      { value: "off", label: "Off" },
    ],
  },
  {
    label: "Mobile push",
    hint: undefined,
    defaultValue: "invites-only",
    options: [
      { value: "invites-only", label: "Interview invites only" },
      { value: "all", label: "All updates" },
      { value: "off", label: "Off" },
    ],
  },
];

const updateToggles = [
  {
    id: "messages",
    title: "Messages from employers",
    description: "A recruiter or hiring manager writes to you directly.",
    defaultChecked: true,
  },
  {
    id: "interview-invites",
    title: "Interview invitations",
    description: "You are invited to a screening call or interview.",
    defaultChecked: true,
  },
  {
    id: "application-status",
    title: "Application status changes",
    description: "One of your applications moves to a new stage.",
    defaultChecked: true,
  },
  {
    id: "matching-roles",
    title: "New roles matching your profile",
    description: "Jobs that fit your skills, location and salary range.",
    defaultChecked: false,
  },
  {
    id: "weekly-digest",
    title: "Weekly job digest",
    description: "A Monday roundup of roles and employer activity.",
    defaultChecked: false,
  },
  {
    id: "product-news",
    title: "Profile tips and product news",
    description: "Occasional advice on getting more employer views.",
    defaultChecked: false,
  },
];

const quietHourTimeOptions = Array.from({ length: 48 }, (_, i) => {
  const value = `${String(Math.floor(i / 2)).padStart(2, "0")}:${
    i % 2 === 0 ? "00" : "30"
  }`;
  return { value, label: value };
});

const quietHours = [
  { label: "Pause from", defaultValue: "18:30" },
  { label: "Resume at", defaultValue: "08:30" },
];

const initialChannelValues: Record<string, string> = Object.fromEntries(
  channels.map((channel) => [channel.label, channel.defaultValue]),
);

const initialToggleValues: Record<string, boolean> = Object.fromEntries(
  updateToggles.map((toggle) => [toggle.id, toggle.defaultChecked]),
);

const initialQuietHourValues: Record<string, string> = Object.fromEntries(
  quietHours.map((field) => [field.label, field.defaultValue]),
);

const INITIAL_WEEKENDS_ONLY = true;

const NotificationsTab = () => {
  const [toggles, setToggles] = useState(initialToggleValues);
  const [weekendsOnly, setWeekendsOnly] = useState(INITIAL_WEEKENDS_ONLY);
  const [channelValues, setChannelValues] = useState(initialChannelValues);
  const [quietHourValues, setQuietHourValues] = useState(
    initialQuietHourValues,
  );

  const handleDiscard = () => {
    setToggles(initialToggleValues);
    setWeekendsOnly(INITIAL_WEEKENDS_ONLY);
    setChannelValues(initialChannelValues);
    setQuietHourValues(initialQuietHourValues);
    toast.info("Changes discarded");
  };

  const handleSave = () => {
    toast.success("Notification preferences saved");
  };

  return (
    <div className="w-full overflow-hidden rounded-xl border border-border bg-card">
      {/* How we reach you */}
      <div className="flex w-full flex-col items-start gap-5 p-6">
        <SectionHeader
          title="How we reach you"
          description="Pick the channels you want employers and updates to reach you on."
        />

        <div className="grid w-full grid-cols-1 gap-5 sm:grid-cols-2">
          {channels.map((channel) => (
            <div key={channel.label} className="flex flex-col gap-1.5">
              <Label>{channel.label}</Label>
              <Select
                value={channelValues[channel.label]}
                onValueChange={(value) =>
                  setChannelValues((prev) => ({
                    ...prev,
                    [channel.label]: value as string,
                  }))
                }
              >
                <SelectTrigger className="h-9! w-full dark:border-border dark:bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {channel.options.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {channel.hint ? (
                <p className="text-sm text-muted-foreground">{channel.hint}</p>
              ) : null}
            </div>
          ))}
        </div>
      </div>

      <Separator />

      {/* What you hear about */}
      <div className="flex w-full flex-col items-start gap-5 p-6">
        <SectionHeader
          title="What you hear about"
          description="Turn each kind of update on or off."
        />

        {updateToggles.map((toggle) => (
          <ToggleRow
            key={toggle.id}
            title={toggle.title}
            description={toggle.description}
            checked={toggles[toggle.id]}
            onCheckedChange={(checked) =>
              setToggles((prev) => ({ ...prev, [toggle.id]: checked }))
            }
          />
        ))}

        <ToggleRow
          title="Account and security alerts"
          description="Sign-in attempts, plan changes and payment notices."
          badge={
            <Badge className="bg-orange-400/10 text-orange-400">
              Always on
            </Badge>
          }
          checked
          disabled
        />
      </div>

      <Separator />

      {/* Quiet hours */}
      <div className="flex w-full flex-col items-start gap-5 p-6">
        <SectionHeader
          title="Quiet hours"
          description="Hold non-urgent updates until you are ready to read them."
        />

        <div className="grid w-full grid-cols-1 gap-5 sm:grid-cols-2">
          {quietHours.map((field) => (
            <div key={field.label} className="flex flex-col gap-1.5">
              <Label>{field.label}</Label>
              <Select
                value={quietHourValues[field.label]}
                onValueChange={(value) =>
                  setQuietHourValues((prev) => ({
                    ...prev,
                    [field.label]: value as string,
                  }))
                }
              >
                <SelectTrigger className="h-9! w-full dark:border-border dark:bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent
                  className="max-h-64"
                  alignItemWithTrigger={false}
                >
                  {quietHourTimeOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}
        </div>

        <ToggleRow
          title="Stay quiet at weekends"
          description="Interview invitations and security alerts still come through."
          checked={weekendsOnly}
          onCheckedChange={setWeekendsOnly}
        />
      </div>

      <Separator />

      {/* Footer */}
      <TabFooter note="These settings follow your account on every device you sign in from.">
        <Button
          variant="outline"
          className="h-9 px-4 rounded-lg hover:bg-background/80 dark:border-border dark:bg-background dark:hover:bg-background/80 cursor-pointer"
          onClick={handleDiscard}
        >
          Discard
        </Button>
        <Button
          onClick={handleSave}
          className="h-9 px-4 rounded-lg hover:bg-primary/80 cursor-pointer"
        >
          Save changes
        </Button>
      </TabFooter>
    </div>
  );
};

export default NotificationsTab;
