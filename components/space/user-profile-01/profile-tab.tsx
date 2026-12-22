"use client";

import { useState, type KeyboardEvent } from "react";
import { toast } from "@/components/ui/toast";
import { CheckCircle2, Upload, X, Plus, Info, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import {
  LabelValueCard,
  SectionHeader,
  TabFooter,
  ToggleRow,
} from "@/components/space/user-profile-01/shared";

type FormState = {
  email: string;
  fullName: string;
  displayName: string;
  headline: string;
  phone: string;
  location: string;
  portfolio: string;
  linkedin: string;
  about: string;
  status: string;
  noticePeriod: string;
  earliestStart: string;
  salaryExpectation: string;
  workSetup: string;
  contractType: string;
};

const initialForm: FormState = {
  email: "adrian.vale@mailbox.co",
  fullName: "Adrian Vale",
  displayName: "Adrian",
  headline: "Product designer focused on design systems",
  phone: "",
  location: "Manchester, United Kingdom",
  portfolio: "https://adrianvale.design",
  linkedin: "linkedin.com/in/adrianvale",
  about:
    "Eight years designing tools for operations teams. Happiest building design systems and getting messy workflows down to something people can actually use.",
  status: "Actively looking",
  noticePeriod: "4 weeks",
  earliestStart: "1 September 2026",
  salaryExpectation: "£65,000 – £75,000",
  workSetup: "Remote, open to hybrid",
  contractType: "Full-time or contract",
};

const initialSkills = [
  "Product design",
  "Design systems",
  "Prototyping",
  "User research",
  "Figma",
  "Webflow",
];

const initialPositionTypes = ["Remote", "Full-time", "Contract"];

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

const noticePeriodOptions = [
  { value: "Immediate", label: "Immediate" },
  { value: "2 weeks", label: "2 weeks" },
  { value: "4 weeks", label: "4 weeks" },
  { value: "8 weeks", label: "8 weeks" },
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

const workSetupOptions = [
  { value: "Remote, open to hybrid", label: "Remote, open to hybrid" },
  { value: "Onsite", label: "Onsite" },
  { value: "Remote only", label: "Remote only" },
];

const contractTypeOptions = [
  { value: "Full-time or contract", label: "Full-time or contract" },
  { value: "Full-time only", label: "Full-time only" },
  { value: "Contract only", label: "Contract only" },
];

const visibilityToggles = [
  {
    id: "search",
    title: "Let employers find me in search",
    description:
      "Your profile shows up when recruiters search by skill, title or location.",
  },
  {
    id: "hide-employer",
    title: "Hide me from my current employer",
    description:
      "We block Sincron Software and any recruiter working for them.",
  },
  {
    id: "salary",
    title: "Show my salary expectation",
    description: 'When off, employers see "on request" instead of a range.',
  },
  {
    id: "exact-location",
    title: "Show my exact location",
    description: "When off, employers only see the city, never a full address.",
  },
] as const;

const initialVisibility: Record<string, boolean> = {
  search: true,
  "hide-employer": true,
  salary: false,
  "exact-location": false,
};

function Chip({
  children,
  onRemove,
}: {
  children: React.ReactNode;
  onRemove: () => void;
}) {
  return (
    <Badge
      variant="outline"
      className="group h-auto rounded-lg border-border bg-muted px-3 py-1.5 text-sm font-normal text-foreground"
    >
      {children}
      <span className="ml-0 flex w-0 shrink-0 items-center justify-center overflow-hidden opacity-0 transition-all duration-150 group-hover:ml-1.5 group-hover:w-3.5 group-hover:opacity-100">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={onRemove}
          aria-label={`Remove ${children}`}
          className="size-3.5 shrink-0 rounded-full text-muted-foreground hover:bg-transparent hover:text-foreground"
        >
          <X className="size-3.5 shrink-0" />
        </Button>
      </span>
    </Badge>
  );
}

function ChipGroup({
  label,
  items,
  onAdd,
  onRemove,
}: {
  label: string;
  items: string[];
  onAdd: (value: string) => void;
  onRemove: (value: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [value, setValue] = useState("");

  const commit = () => {
    const trimmed = value.trim();
    if (trimmed && !items.includes(trimmed)) {
      onAdd(trimmed);
    }
    setValue("");
    setAdding(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commit();
    }
    if (event.key === "Escape") {
      setValue("");
      setAdding(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <Label>{label}</Label>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <Chip key={item} onRemove={() => onRemove(item)}>
            {item}
          </Chip>
        ))}
        {adding ? (
          <Input
            autoFocus
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={commit}
            placeholder="Type and press Enter"
            className="h-9 w-40 dark:border-border dark:bg-background"
          />
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={() => setAdding(true)}
            className="h-auto rounded-lg border-dashed px-3 py-1.5 text-sm font-normal text-muted-foreground shadow-none hover:bg-background/80 hover:text-foreground dark:bg-transparent dark:hover:bg-background/80 cursor-pointer"
          >
            <Plus className="size-4" />
            Add
          </Button>
        )}
      </div>
    </div>
  );
}

function Field({
  label,
  children,
  hint,
  labelClassName,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
  labelClassName?: string;
}) {
  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <Label className={labelClassName}>{label}</Label>
      {children}
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

const ProfileTab = () => {
  const [form, setForm] = useState<FormState>(initialForm);
  const [skills, setSkills] = useState<string[]>(initialSkills);
  const [positionTypes, setPositionTypes] =
    useState<string[]>(initialPositionTypes);
  const [visibility, setVisibility] =
    useState<Record<string, boolean>>(initialVisibility);
  const [emailEditing, setEmailEditing] = useState(false);

  const updateField = <K extends keyof FormState>(
    key: K,
    value: FormState[K],
  ) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleDiscard = () => {
    setForm(initialForm);
    setSkills(initialSkills);
    setPositionTypes(initialPositionTypes);
    setVisibility(initialVisibility);
    setEmailEditing(false);
    toast.info("Changes discarded");
  };

  const handleSave = () => {
    toast.success("Profile changes saved");
  };

  const locationLabel =
    locationOptions.find((option) => option.value === form.location)?.label ??
    form.location;
  const statusLabel =
    statusOptions.find((option) => option.value === form.status)?.label ??
    form.status;

  const metaRows = [
    { label: "Location", value: locationLabel },
    { label: "Time zone", value: "UTC+1 (BST)" },
    { label: "Open to offers", value: statusLabel },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Identity card */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="relative h-28 w-full bg-linear-to-r from-teal-400 via-sky-400 to-blue-500">
          <div className="absolute right-4 top-4 flex items-center gap-1.5">
            <Button
              type="button"
              size="icon-sm"
              onClick={() =>
                toast.info("Banner editor is not wired up in this demo")
              }
              className="size-7.5 rounded-full bg-background text-foreground shadow-xs hover:bg-background/80 cursor-pointer"
            >
              <PenLine className="size-3.5" />
            </Button>
            <Badge className="h-7 gap-1.5 rounded-full bg-background px-3 py-1 text-foreground">
              <CheckCircle2 className="size-4" />
              Verified
            </Badge>
          </div>
        </div>

        <div className="relative flex flex-col gap-5 pt-16 px-5 pb-5 sm:px-6 sm:pb-6">
          <div className="absolute -top-12.25 left-6 size-24.5 overflow-hidden rounded-full border-[3.5px] border-background">
            <img
              src="https://images.shadcnspace.com/assets/profiles/albert-1.webp"
              alt={form.fullName}
              className="size-full object-cover"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <h2 className="text-2xl md:text-3xl font-medium tracking-tight text-foreground">
                  {form.fullName}
                </h2>
                <Badge className="h-7 rounded-full bg-blue-500/10 px-3 text-sm text-blue-500">
                  Product Designer
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Available from 1 March · 4 weeks notice
              </p>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                onClick={() =>
                  toast.info("Photo upload is not wired up in this demo")
                }
                className="h-9 rounded-lg hover:bg-background/80 dark:border-border dark:bg-background dark:hover:bg-background/80 cursor-pointer"
              >
                <Upload className="size-4" />
                Upload photo
              </Button>
              <Button
                variant="ghost"
                onClick={() => toast.info("Photo removed")}
                className="h-9 rounded-lg text-muted-foreground cursor-pointer hover:bg-destructive/10 dark:hover:bg-destructive/10 hover:text-destructive"
              >
                <X className="size-4" />
                Remove
              </Button>
            </div>
          </div>

          <ChipGroup
            label="Skills"
            items={skills}
            onAdd={(value) => setSkills((prev) => [...prev, value])}
            onRemove={(value) =>
              setSkills((prev) => prev.filter((item) => item !== value))
            }
          />

          <ChipGroup
            label="Position type"
            items={positionTypes}
            onAdd={(value) => setPositionTypes((prev) => [...prev, value])}
            onRemove={(value) =>
              setPositionTypes((prev) => prev.filter((item) => item !== value))
            }
          />

          <div className="flex flex-col gap-3 sm:flex-row">
            {metaRows.map((row) => (
              <LabelValueCard
                key={row.label}
                label={row.label}
                value={row.value}
                className="flex-1"
              />
            ))}
          </div>
        </div>
      </div>

      {/* Profile details card */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <SectionHeader
            title="Personal information"
            description="How you are identified to employers across the platform."
          />

          <div className="flex flex-col gap-6 sm:flex-row">
            <Field label="Full name">
              <Input
                value={form.fullName}
                onChange={(event) =>
                  updateField("fullName", event.target.value)
                }
                className="h-9 dark:border-border dark:bg-background"
              />
            </Field>
            <Field label="Display name" hint="Used on messages and shortlists.">
              <Input
                value={form.displayName}
                onChange={(event) =>
                  updateField("displayName", event.target.value)
                }
                className="h-9 dark:border-border dark:bg-background"
              />
            </Field>
          </div>

          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <div className="flex flex-1 flex-col gap-1.5">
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
              labelClassName="h-5"
              hint="The line under your name in employer search results."
            >
              <Input
                value={form.headline}
                onChange={(event) =>
                  updateField("headline", event.target.value)
                }
                className="h-9 dark:border-border dark:bg-background"
              />
            </Field>
          </div>

          <div className="flex flex-col gap-6 sm:flex-row">
            <div className="flex flex-1 flex-col gap-1.5">
              <div className="flex items-center gap-1.5">
                <Label>Phone</Label>
                <Info className="size-4 text-muted-foreground" />
              </div>
              <Input
                value={form.phone}
                onChange={(event) => updateField("phone", event.target.value)}
                placeholder="Add a number so employers can call you"
                className="h-9 dark:border-border dark:bg-background"
              />
            </div>
            <Field label="Location" labelClassName="h-4">
              <Select
                value={form.location}
                onValueChange={(value) =>
                  updateField("location", value as string)
                }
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
          </div>

          <div className="flex flex-col gap-6 sm:flex-row">
            <Field label="Portfolio">
              <Input
                value={form.portfolio}
                onChange={(event) =>
                  updateField("portfolio", event.target.value)
                }
                className="h-9 dark:border-border dark:bg-background"
              />
            </Field>
            <Field label="LinkedIn">
              <Input
                value={form.linkedin}
                onChange={(event) =>
                  updateField("linkedin", event.target.value)
                }
                className="h-9 dark:border-border dark:bg-background"
              />
            </Field>
          </div>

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

        <div className="flex flex-col gap-5 p-6">
          <SectionHeader
            title="Availability"
            description="What you are looking for. Shared only with employers you apply to."
          />

          <div className="flex flex-col gap-6 sm:flex-row">
            <Field
              label="Status"
              hint="Shows as a green marker on your profile card."
            >
              <Select
                value={form.status}
                onValueChange={(value) =>
                  updateField("status", value as string)
                }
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
            <Field
              label="Notice period"
              hint="Employers use this to plan interview timings."
            >
              <Select
                value={form.noticePeriod}
                onValueChange={(value) =>
                  updateField("noticePeriod", value as string)
                }
              >
                <SelectTrigger className="h-9! w-full dark:border-border dark:bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {noticePeriodOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <div className="flex flex-col gap-6 sm:flex-row">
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

          <div className="flex flex-col gap-6 sm:flex-row">
            <Field label="Work setup">
              <Select
                value={form.workSetup}
                onValueChange={(value) =>
                  updateField("workSetup", value as string)
                }
              >
                <SelectTrigger className="h-9! w-full dark:border-border dark:bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {workSetupOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Contract type">
              <Select
                value={form.contractType}
                onValueChange={(value) =>
                  updateField("contractType", value as string)
                }
              >
                <SelectTrigger className="h-9! w-full dark:border-border dark:bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {contractTypeOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
        </div>

        <Separator />

        <div className="flex flex-col gap-5 border-b border-border p-6">
          <SectionHeader
            title="Who can see you"
            description="Control how much of your profile is public."
          />

          {visibilityToggles.map((toggle) => (
            <ToggleRow
              key={toggle.id}
              title={toggle.title}
              description={toggle.description}
              checked={visibility[toggle.id]}
              onCheckedChange={(checked) =>
                setVisibility((prev) => ({ ...prev, [toggle.id]: checked }))
              }
            />
          ))}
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
    </div>
  );
};

export default ProfileTab;
