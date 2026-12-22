"use client";

import { useState } from "react";
import { toast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  SectionHeader,
  TabFooter,
} from "@/components/space/user-profile-02/shared";

type FormState = {
  fullName: string;
  email: string;
  headline: string;
  location: string;
  portfolio: string;
  linkedin: string;
  about: string;
  status: string;
  earliestStart: string;
  salaryExpectation: string;
};

const initialForm: FormState = {
  fullName: "Adrian Vale",
  email: "adrian.vale@mailbox.co",
  headline: "Product designer focused on design systems",
  location: "Manchester, United Kingdom",
  portfolio: "https://adrianvale.design",
  linkedin: "linkedin.com/in/adrianvale",
  about:
    "Eight years designing tools for operations teams. Happiest building design systems and getting messy workflows down to something people can actually use.",
  status: "Actively looking",
  earliestStart: "1 September 2026",
  salaryExpectation: "£65,000 – £75,000",
};

const locationOptions = [
  { value: "Manchester, United Kingdom", label: "Manchester, United Kingdom" },
  { value: "London, United Kingdom", label: "London, United Kingdom" },
  { value: "Remote", label: "Remote" },
];

const statusOptions = [
  { value: "Actively looking", label: "Actively looking" },
  { value: "Open to offers", label: "Open to offers" },
  { value: "Not looking", label: "Not looking" },
];

const earliestStartOptions = [
  { value: "1 September 2026", label: "1 September 2026" },
  { value: "1 October 2026", label: "1 October 2026" },
  { value: "1 November 2026", label: "1 November 2026" },
];

const salaryOptions = [
  { value: "£55,000 – £65,000", label: "£55,000 – £65,000" },
  { value: "£65,000 – £75,000", label: "£65,000 – £75,000" },
  { value: "£75,000 – £85,000", label: "£75,000 – £85,000" },
];

function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="flex w-full flex-col gap-1.5">
      <Label>{label}</Label>
      {children}
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

const ProfileTab = () => {
  const [form, setForm] = useState<FormState>(initialForm);
  const [emailEditing, setEmailEditing] = useState(false);

  const updateField = <K extends keyof FormState>(
    key: K,
    value: FormState[K],
  ) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleDiscard = () => {
    setForm(initialForm);
    setEmailEditing(false);
    toast.info("Changes discarded");
  };

  const handleSave = () => {
    toast.success("Profile changes saved");
  };

  return (
    <div className="w-full bg-card">
      <div className="flex flex-col gap-5 p-5 sm:p-6">
        <SectionHeader
          title="Personal information"
          description="How you are identified to employers across the platform."
        />

        <Field label="Full name">
          <Input
            value={form.fullName}
            onChange={(event) => updateField("fullName", event.target.value)}
            className="h-9 dark:border-border dark:bg-background"
          />
        </Field>

        <div className="flex w-full flex-col gap-1.5">
          <div className="flex h-5 items-center gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Badge className="font-normal bg-teal-400/10 text-teal-400">
              Verified
            </Badge>
          </div>
          <div className="flex h-9 items-center rounded-lg border border-border pl-2.5 pr-1.5 focus-within:ring-3 focus-within:ring-ring/50">
            <Input
              id="email"
              type="email"
              value={form.email}
              onChange={(event) => updateField("email", event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  setEmailEditing(false);
                  toast.success("Email updated");
                }
              }}
              disabled={!emailEditing}
              className="h-auto min-w-0 flex-1 border-0 bg-transparent dark:border-border p-0 py-0 text-sm shadow-none focus-visible:border-0 focus-visible:ring-0 disabled:cursor-default disabled:bg-transparent disabled:opacity-100 disabled:text-muted-foreground dark:bg-transparent dark:disabled:bg-transparent dark:disabled:text-muted-foreground"
            />
            {emailEditing ? (
              <Button
                type="button"
                className="h-5 text-xs font-normal rounded-full hover:bg-primary/80 cursor-pointer"
                onClick={() => {
                  setEmailEditing(false);
                  toast.success("Email updated");
                }}
              >
                Update
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                className="h-5 text-xs font-normal rounded-full cursor-pointer"
                onClick={() => setEmailEditing(true)}
              >
                Change
              </Button>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Used to sign in and to receive interview invitations.
          </p>
        </div>

        <Field
          label="Headline"
          hint="The line under your name in employer search results."
        >
          <Input
            value={form.headline}
            onChange={(event) => updateField("headline", event.target.value)}
            className="h-9 dark:border-border dark:bg-background"
          />
        </Field>

        <Field label="Location">
          <Select
            value={form.location}
            onValueChange={(value) => updateField("location", value as string)}
          >
            <SelectTrigger className="h-9! w-full dark:border-border dark:bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {locationOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field label="Portfolio">
          <Input
            value={form.portfolio}
            onChange={(event) => updateField("portfolio", event.target.value)}
            className="h-9 dark:border-border dark:bg-background"
          />
        </Field>

        <Field label="LinkedIn">
          <Input
            value={form.linkedin}
            onChange={(event) => updateField("linkedin", event.target.value)}
            className="h-9 dark:border-border dark:bg-background"
          />
        </Field>

        <Field
          label="About"
          hint="The first thing employers read on your profile. 160 characters left."
        >
          <Textarea
            value={form.about}
            onChange={(event) => updateField("about", event.target.value)}
            rows={3}
            className="dark:border-border dark:bg-background"
          />
        </Field>
      </div>

      <Separator />

      <div className="flex flex-col gap-5 p-5 sm:p-6">
        <SectionHeader
          title="Availability"
          description="What you are looking for. Shared only with employers you apply to."
        />

        <Field
          label="Status"
          hint="Shows as a green marker on your profile card."
        >
          <Select
            value={form.status}
            onValueChange={(value) => updateField("status", value as string)}
          >
            <SelectTrigger className="h-9! w-full dark:border-border dark:bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {statusOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field label="Earliest start">
          <Select
            value={form.earliestStart}
            onValueChange={(value) =>
              updateField("earliestStart", value as string)
            }
          >
            <SelectTrigger className="h-9! w-full dark:border-border dark:bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {earliestStartOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field label="Salary expectation">
          <Select
            value={form.salaryExpectation}
            onValueChange={(value) =>
              updateField("salaryExpectation", value as string)
            }
          >
            <SelectTrigger className="h-9! w-full dark:border-border dark:bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {salaryOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>

      <TabFooter note="Profile changes reach employers within a few minutes.">
        <Button
          variant="outline"
          onClick={handleDiscard}
          className="h-9 px-4 rounded-lg hover:bg-background/80 dark:border-border dark:bg-background dark:hover:bg-background/80 cursor-pointer"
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

export default ProfileTab;
