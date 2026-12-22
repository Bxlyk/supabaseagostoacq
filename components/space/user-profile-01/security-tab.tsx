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
import { Laptop, Smartphone, Monitor } from "lucide-react";
import {
  SectionHeader,
  TabFooter,
  ToggleRow,
} from "@/components/space/user-profile-01/shared";

const preferences = [
  {
    id: "code-new-device",
    title: "Ask for a code on every new device",
    description:
      "A second factor is required even on devices you have used before.",
    defaultChecked: true,
  },
  {
    id: "email-signins",
    title: "Email me about new sign-ins",
    description:
      "You get a message whenever your account is opened somewhere new.",
    defaultChecked: true,
  },
  {
    id: "idle-signout",
    title: "Sign me out after 30 days idle",
    description: "Ends sessions that have gone unused for a month.",
    defaultChecked: false,
  },
];

const initialSessions = [
  {
    id: "macbook",
    icon: Laptop,
    name: "MacBook Pro",
    meta: "Chrome · Manchester, United Kingdom",
    current: true,
  },
  {
    id: "iphone",
    icon: Smartphone,
    name: "iPhone 15",
    meta: "Mobile app · Last active 2 hours ago",
    current: false,
  },
  {
    id: "windows",
    icon: Monitor,
    name: "Windows desktop",
    meta: "Edge · London, United Kingdom · 6 days ago",
    current: false,
  },
];

const TOTAL_RECOVERY_CODES = 10;
const INITIAL_UNUSED_CODES = 3;

const SecurityTab = () => {
  const [toggles, setToggles] = useState(() =>
    Object.fromEntries(preferences.map((p) => [p.id, p.defaultChecked])),
  );
  const [twoFactorMethod, setTwoFactorMethod] = useState("authenticator");
  const [unusedCodes, setUnusedCodes] = useState(INITIAL_UNUSED_CODES);
  const [sessions, setSessions] = useState(initialSessions);

  const handleChangePassword = () => {
    toast.info("Password change is not wired up in this demo");
  };

  const handleRegenerateCodes = () => {
    setUnusedCodes(TOTAL_RECOVERY_CODES);
    toast.success("Recovery codes regenerated");
  };

  const handleSignOut = (id: string, name: string) => {
    setSessions((prev) => prev.filter((session) => session.id !== id));
    toast.success(`Signed out of ${name}`);
  };

  const handleSignOutEverywhere = () => {
    setSessions((prev) => prev.filter((session) => session.current));
    toast.success("Signed out of all other devices");
  };

  const handleSaveSecurity = () => {
    toast.success("Security settings saved");
  };

  return (
    <div className="w-full overflow-hidden rounded-xl border border-border bg-card">
      {/* Sign-in */}
      <div className="flex w-full flex-col items-start gap-5 p-6">
        <SectionHeader
          title="Sign-in"
          description="How you get into your account and prove it is you."
        />

        <div className="grid w-full grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <div className="flex h-5 items-center">
              <Label>Password</Label>
            </div>
            <div className="flex h-9 w-full items-center justify-between rounded-lg border border-border bg-background px-3 py-2">
              <span className="text-sm text-muted-foreground">
                Last changed 3 months ago
              </span>
              <Button
                variant="secondary"
                className="h-5 text-xs font-normal rounded-full cursor-pointer"
                onClick={handleChangePassword}
              >
                Change
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              Use at least 12 characters and avoid anything reused elsewhere.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex h-5 items-center gap-1.5">
              <Label>Two-factor authentication</Label>
              <Badge className="bg-teal-400/10 text-teal-400">On</Badge>
            </div>
            <Select
              value={twoFactorMethod}
              onValueChange={(value) => setTwoFactorMethod(value as string)}
            >
              <SelectTrigger className="h-9! w-full dark:border-border dark:bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="authenticator">Authenticator app</SelectItem>
                <SelectItem value="sms">SMS</SelectItem>
                <SelectItem value="security-key">Security key</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">
              Used to sign in and to receive interview invitations.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Backup email</Label>
            <div className="flex h-9 w-full items-center rounded-lg border border-border bg-background px-3 py-2">
              <span className="text-sm text-muted-foreground">
                a.vale@personalmail.co
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              Only used if you lose access to your authenticator.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Recovery codes</Label>
            <div className="flex h-9 w-full items-center justify-between rounded-lg border border-border bg-background px-3 py-2">
              <span className="text-sm text-muted-foreground">
                {unusedCodes} of {TOTAL_RECOVERY_CODES} still unused
              </span>
              <Button
                variant="secondary"
                className="h-5 text-xs font-normal rounded-full cursor-pointer"
                onClick={handleRegenerateCodes}
              >
                Regenerate
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              Download these and keep them somewhere offline.
            </p>
          </div>
        </div>
      </div>

      <Separator />

      {/* Security preferences */}
      <div className="flex w-full flex-col items-start gap-5 p-6">
        <SectionHeader
          title="Security preferences"
          description="Extra checks we can run on your account."
        />

        {preferences.map((pref) => (
          <ToggleRow
            key={pref.id}
            title={pref.title}
            description={pref.description}
            checked={toggles[pref.id]}
            onCheckedChange={(checked) =>
              setToggles((prev) => ({ ...prev, [pref.id]: checked }))
            }
          />
        ))}
      </div>

      <Separator />

      {/* Where you are signed in */}
      <div className="flex w-full flex-col items-start gap-5 p-6">
        <SectionHeader
          title="Where you are signed in"
          description="Devices with an open session on your account right now."
        />

        {sessions.map((session) => (
          <div key={session.id} className="flex w-full items-center gap-5">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <div className="flex h-10 shrink-0 items-center rounded-lg bg-secondary px-3">
                <session.icon className="size-4 text-foreground" />
              </div>
              <div className="flex flex-col text-sm">
                <p className="font-medium text-foreground">{session.name}</p>
                <p className="text-muted-foreground">{session.meta}</p>
              </div>
            </div>
            {session.current ? (
              <Badge variant="secondary" className="h-6">
                This device
              </Badge>
            ) : (
              <Button
                variant="outline"
                className="h-9 rounded-lg hover:bg-background/80 dark:border-border dark:bg-background dark:hover:bg-background/80 cursor-pointer"
                onClick={() => handleSignOut(session.id, session.name)}
              >
                Sign out
              </Button>
            )}
          </div>
        ))}
      </div>

      <Separator />

      {/* Footer */}
      <TabFooter note="Every security change is recorded in your account activity log.">
        <Button
          variant="outline"
          className="h-9 px-4 rounded-lg hover:bg-background/80 dark:border-border dark:bg-background dark:hover:bg-background/80 cursor-pointer"
          onClick={handleSignOutEverywhere}
        >
          Sign out everywhere
        </Button>
        <Button
          onClick={handleSaveSecurity}
          className="h-9 px-4 rounded-lg hover:bg-primary/80 cursor-pointer"
        >
          Save changes
        </Button>
      </TabFooter>
    </div>
  );
};

export default SecurityTab;
