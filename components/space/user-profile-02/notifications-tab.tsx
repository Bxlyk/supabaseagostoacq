"use client";

import { useState } from "react";
import { toast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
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
} from "@/components/space/user-profile-02/shared";

const emailDigestOptions = [
  { value: "every-update", label: "Every update" },
  { value: "daily-digest", label: "One digest a day" },
  { value: "off", label: "Off" },
];

const updateToggles = [
  {
    id: "messages",
    title: "Messages from employers",
    description: "A recruiter or hiring manager writes to you directly.",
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
    id: "product-news",
    title: "Profile tips and product news",
    description: "Occasional advice on getting more employer views.",
    defaultChecked: false,
  },
];

const initialToggleValues: Record<string, boolean> = Object.fromEntries(
  updateToggles.map((toggle) => [toggle.id, toggle.defaultChecked]),
);

const INITIAL_EMAIL_DIGEST = "daily-digest";
const INITIAL_MOBILE_PUSH = true;

const NotificationsTab = () => {
  const [toggles, setToggles] = useState(initialToggleValues);
  const [emailDigest, setEmailDigest] = useState(INITIAL_EMAIL_DIGEST);
  const [mobilePush, setMobilePush] = useState(INITIAL_MOBILE_PUSH);

  const handleDiscard = () => {
    setToggles(initialToggleValues);
    setEmailDigest(INITIAL_EMAIL_DIGEST);
    setMobilePush(INITIAL_MOBILE_PUSH);
    toast.info("Changes discarded");
  };

  const handleSave = () => {
    toast.success("Notification preferences saved");
  };

  return (
    <div className="w-full bg-card">
      <div className="flex w-full flex-col items-start gap-5 p-5 sm:p-6">
        <SectionHeader
          title="How we reach you"
          description="Pick the channels you want employers and updates to reach you on."
        />

        <div className="flex w-full flex-col gap-1.5">
          <Label>Email digest</Label>
          <Select
            value={emailDigest}
            onValueChange={(value) => setEmailDigest(value as string)}
          >
            <SelectTrigger className="h-9! w-full dark:border-border dark:bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {emailDigestOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex w-full items-center gap-5">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
            <p className="font-medium text-foreground">Mobile push</p>
            <p className="text-muted-foreground">
              Push notifications for time-sensitive updates.
            </p>
          </div>
          <Switch checked={mobilePush} onCheckedChange={setMobilePush} />
        </div>
      </div>

      <Separator />

      <div className="flex w-full flex-col items-start gap-4 p-5 sm:p-6">
        <SectionHeader
          title="What you hear about"
          description="Turn each kind of update on or off."
        />

        {updateToggles.map((toggle) => (
          <div key={toggle.id} className="flex w-full items-center gap-5">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
              <p className="font-medium text-foreground">{toggle.title}</p>
              <p className="text-muted-foreground">{toggle.description}</p>
            </div>
            <Switch
              checked={toggles[toggle.id]}
              onCheckedChange={(checked) =>
                setToggles((prev) => ({ ...prev, [toggle.id]: checked }))
              }
            />
          </div>
        ))}

        <div className="flex w-full items-center gap-5">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
            <div className="flex items-center gap-1">
              <p className="font-medium text-foreground">
                Account and security alerts
              </p>
              <Badge className="bg-orange-400/10 text-orange-400">
                Always on
              </Badge>
            </div>
            <p className="text-muted-foreground">
              Sign-in attempts, plan changes and payment notices.
            </p>
          </div>
          <Switch checked disabled />
        </div>
      </div>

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
