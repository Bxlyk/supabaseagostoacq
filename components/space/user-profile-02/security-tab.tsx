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
import { Laptop, Smartphone, Monitor, Trash2 } from "lucide-react";
import {
  SectionHeader,
  TabFooter,
} from "@/components/space/user-profile-02/shared";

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
  const [twoFactorMethod, setTwoFactorMethod] = useState("authenticator");
  const [unusedCodes, setUnusedCodes] = useState(INITIAL_UNUSED_CODES);
  const [emailOnSignIn, setEmailOnSignIn] = useState(true);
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
    <div className="w-full bg-card">
      <div className="flex w-full flex-col items-start gap-5 p-5 sm:p-6">
        <SectionHeader
          title="Sign-in"
          description="How you get into your account and prove it is you."
        />

        <div className="flex w-full flex-col gap-1.5">
          <Label>Password</Label>
          <div className="flex h-9 w-full items-center justify-between rounded-lg border border-border px-3 py-2">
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

        <div className="flex w-full flex-col gap-1.5">
          <div className="flex items-center gap-1.5">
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
          <div className="flex w-full items-center justify-between pt-0.5">
            <span className="text-sm text-muted-foreground">
              {unusedCodes} of {TOTAL_RECOVERY_CODES} unused
            </span>
            <Button
              variant="secondary"
              className="h-5 text-xs font-normal rounded-full cursor-pointer"
              onClick={handleRegenerateCodes}
            >
              Regenerate
            </Button>
          </div>
        </div>

        <div className="flex w-full items-center gap-5">
          <div className="flex flex-1 flex-col gap-0.5 text-sm">
            <p className="font-medium text-foreground">
              Email me about new sign-ins
            </p>
            <p className="text-muted-foreground">
              You get a message whenever your account is opened somewhere new.
            </p>
          </div>
          <Switch checked={emailOnSignIn} onCheckedChange={setEmailOnSignIn} />
        </div>
      </div>

      <Separator />

      <div className="flex w-full flex-col items-start gap-5 p-5 sm:p-6">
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
              <div className="flex min-w-0 flex-1 flex-col text-sm">
                <p className="font-medium text-foreground truncate">
                  {session.name}
                </p>
                <p className="text-muted-foreground truncate">{session.meta}</p>
              </div>
            </div>
            {session.current ? (
              <span className="text-sm text-muted-foreground opacity-50">
                Current
              </span>
            ) : (
              <Button
                variant="ghost"
                className="h-9 rounded-lg text-destructive cursor-pointer hover:bg-destructive/10 dark:hover:bg-destructive/10 hover:text-destructive"
                onClick={() => handleSignOut(session.id, session.name)}
              >
                Sign out
              </Button>
            )}
          </div>
        ))}

        <Button
          variant="ghost"
          onClick={handleSignOutEverywhere}
          className="h-9 rounded-lg text-foreground cursor-pointer hover:bg-destructive/10 dark:hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="size-4" />
          Sign out of all other devices
        </Button>
      </div>

      <TabFooter note="Every security change is recorded in your account activity log.">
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
