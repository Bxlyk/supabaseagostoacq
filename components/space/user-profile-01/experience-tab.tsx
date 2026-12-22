"use client";

import { Fragment, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  Link,
  PenLine,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/components/ui/toast";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  LabelValueCard,
  SectionHeader,
} from "@/components/space/user-profile-01/shared";

const avatar = (name: string) =>
  `https://images.shadcnspace.com/assets/profiles/${name}.webp`;

const identity = {
  avatar: avatar("albert-1"),
  name: "Adrian Vale",
  role: "Product Designer",
  availability: "Available from 1 March · 4 weeks notice",
  skills: [
    "Product design",
    "Design systems",
    "Prototyping",
    "User research",
    "Figma",
  ],
  positionTypes: ["Remote", "Full-time", "Contract"],
  meta: [
    { label: "Location", value: "Manchester, United Kingdom" },
    { label: "Time zone", value: "UTC+1 (BST)" },
    { label: "Open to offers", value: "Actively looking" },
  ],
};

const stats = [
  { label: "Applications sent", value: "12" },
  { label: "Active interviews", value: "3" },
  { label: "Profile views", value: "148" },
  { label: "Total experience", value: "8 yrs" },
];

const swatch = {
  teal: "bg-teal-400/10 text-teal-400",
  blue: "bg-blue-500/10 text-blue-500",
  orange: "bg-orange-400/10 text-orange-400",
  sky: "bg-sky-400/10 text-sky-400",
  red: "bg-red-500/10 text-red-500",
  muted: "bg-muted text-foreground",
} as const;

type SwatchKey = keyof typeof swatch;

type Application = {
  id: number;
  initial: string;
  color: SwatchKey;
  role: string;
  company: string;
  applied: string;
  status: string;
  statusColor: SwatchKey;
};

const applications: Application[] = [
  {
    id: 1,
    initial: "S",
    color: "blue",
    role: "Senior Product Designer",
    company: "Saasify · Remote",
    applied: "Applied 12 Jan",
    status: "Screening",
    statusColor: "blue",
  },
  {
    id: 2,
    initial: "D",
    color: "orange",
    role: "Design Systems Lead",
    company: "Diffco LLC · Manchester, UK",
    applied: "Applied 4 Jan",
    status: "Technical interview",
    statusColor: "orange",
  },
  {
    id: 3,
    initial: "N",
    color: "sky",
    role: "Product Designer",
    company: "Northgate · London, UK",
    applied: "Applied 18 Dec",
    status: "Final decision",
    statusColor: "teal",
  },
  {
    id: 4,
    initial: "Z",
    color: "red",
    role: "UX Designer",
    company: "Zass Software · Remote",
    applied: "Applied 2 Dec",
    status: "Not progressing",
    statusColor: "muted",
  },
];

const earlierApplications: Application[] = [
  {
    id: 5,
    initial: "M",
    color: "sky",
    role: "Product Designer",
    company: "Meridian · Manchester, UK",
    applied: "Applied 20 Nov",
    status: "Not progressing",
    statusColor: "muted",
  },
  {
    id: 6,
    initial: "V",
    color: "blue",
    role: "UX Designer",
    company: "Voxel · Remote",
    applied: "Applied 8 Nov",
    status: "Screening",
    statusColor: "blue",
  },
  {
    id: 7,
    initial: "H",
    color: "orange",
    role: "Senior Designer",
    company: "Harlow & Co · London, UK",
    applied: "Applied 22 Oct",
    status: "Not progressing",
    statusColor: "muted",
  },
];

type Experience = {
  id: number;
  initial: string;
  color: SwatchKey;
  role: string;
  company: string;
  description: string;
};

const initialExperience: Experience[] = [
  {
    id: 1,
    initial: "S",
    color: "blue",
    role: "Lead Product Designer",
    company: "Sincron Software · 2020 — Present · Manchester, UK",
    description:
      "Owns the design system and runs research for the platform team.",
  },
  {
    id: 2,
    initial: "Z",
    color: "red",
    role: "Product Designer",
    company: "Zass Software · 2019 — 2020 · Remote",
    description:
      "Shipped the onboarding rebuild and the first component library.",
  },
  {
    id: 3,
    initial: "D",
    color: "orange",
    role: "Senior Frontend Designer",
    company: "DoorDash · 2017 — 2019 · London, UK",
    description: "Worked across merchant tooling and the internal design kit.",
  },
];

const ExperienceTab = () => {
  const [showMoreApplications, setShowMoreApplications] = useState(false);
  const [experienceList] = useState<Experience[]>(initialExperience);

  const visibleApplications = showMoreApplications
    ? [...applications, ...earlierApplications]
    : applications;

  const handlePreviewProfile = () => {
    toast.info("Opening public profile preview");
  };

  const handleCopyProfileLink = async () => {
    try {
      await navigator.clipboard.writeText(
        "https://shadcnspace.com/talent/adrian-vale",
      );
      toast.success("Profile link copied");
    } catch {
      toast.error("Could not copy the link");
    }
  };

  const handleBrowseOpenRoles = () => {
    toast.info("Browsing open roles is not wired up in this demo");
  };

  const handleEditRole = (role: Experience) => {
    toast.info(`Editing ${role.role} is not wired up in this demo`);
  };

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="w-full overflow-hidden rounded-xl border border-border bg-card">
        <div className="relative h-28 w-full bg-linear-to-r from-teal-400 via-sky-400 via-55% to-blue-500">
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
              src={identity.avatar}
              alt={identity.name}
              className="size-full object-cover"
            />
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-2xl md:text-3xl font-medium tracking-tight text-foreground">
                {identity.name}
              </p>
              <Badge className="h-7 rounded-full bg-blue-500/10 px-3 text-sm text-blue-500">
                {identity.role}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {identity.availability}
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <Label>Skills</Label>
            <div className="flex flex-wrap gap-2">
              {identity.skills.map((skill) => (
                <Badge
                  key={skill}
                  variant="outline"
                  className="group h-auto rounded-lg border-border bg-muted px-3 py-1.5 text-sm font-normal text-foreground"
                >
                  {skill}
                </Badge>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <Label>Position type</Label>
            <div className="flex flex-wrap gap-2">
              {identity.positionTypes.map((type) => (
                <Badge
                  key={type}
                  variant="outline"
                  className="group h-auto rounded-lg border-border bg-muted px-3 py-1.5 text-sm font-normal text-foreground"
                >
                  {type}
                </Badge>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            {identity.meta.map((item) => (
              <LabelValueCard
                key={item.label}
                label={item.label}
                value={item.value}
                className="flex-1"
              />
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              size="sm"
              onClick={handlePreviewProfile}
              className="h-9 w-full px-4 rounded-lg sm:w-auto"
            >
              <Eye className="size-4" />
              Preview public profile
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyProfileLink}
              className="h-9 w-full px-4 rounded-lg hover:bg-background/80 dark:border-border dark:bg-background dark:hover:bg-background/80 sm:w-auto"
            >
              <Link className="size-4" />
              Copy profile link
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <LabelValueCard
            key={stat.label}
            label={stat.label}
            value={stat.value}
            reverse
            className="rounded-xl py-4"
            contentClassName="px-5"
            valueClassName="text-3xl font-medium tracking-tight text-foreground"
          />
        ))}
      </div>

      <div className="w-full rounded-xl border border-border bg-card">
        <div className="flex flex-col gap-3 px-6 pb-5 pt-6 sm:flex-row sm:items-center sm:gap-5">
          <SectionHeader
            className="flex-1"
            title="Job applications"
            description="Roles you have applied to and how far each one has progressed."
          />
          <Button
            variant="outline"
            onClick={handleBrowseOpenRoles}
            className="h-9 w-fit px-4 rounded-lg hover:bg-background/80 dark:border-border dark:bg-background dark:hover:bg-background/80 cursor-pointer"
          >
            Browse open roles
          </Button>
        </div>
        <div className="flex flex-col">
          {visibleApplications.map((app, index) => (
            <Fragment key={app.id}>
              {index > 0 && <Separator />}
              <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 gap-2">
                  <div
                    className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${swatch[app.color]}`}
                  >
                    <span className="text-base font-medium">{app.initial}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {app.role}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">
                      {app.company}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3.5 sm:justify-end">
                  <p className="whitespace-nowrap text-sm text-muted-foreground">
                    {app.applied}
                  </p>
                  <div className="flex items-center gap-1 sm:gap-3.5">
                    <Badge
                      className={`rounded-full ${swatch[app.statusColor]}`}
                    >
                      {app.status}
                    </Badge>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </div>
                </div>
              </div>
            </Fragment>
          ))}
        </div>
        <Button
          type="button"
          variant="ghost"
          onClick={() => setShowMoreApplications((prev) => !prev)}
          className="h-auto w-full justify-center gap-2 rounded-t-none rounded-b-xl bg-muted px-6 py-4 text-sm font-medium text-foreground hover:bg-muted/80"
        >
          {showMoreApplications
            ? "Show fewer applications"
            : `See ${earlierApplications.length} earlier applications`}
          <ChevronDown
            className={`size-4 transition-transform ${showMoreApplications ? "rotate-180" : ""}`}
          />
        </Button>
      </div>

      <div className="w-full rounded-xl border border-border bg-card">
        <div className="flex flex-col gap-3 px-6 pb-5 pt-6 sm:flex-row sm:items-center sm:gap-5">
          <SectionHeader
            className="flex-1"
            title="Experience"
            description="Your work history. Employers see this on your profile."
          />
          <Button
            variant="outline"
            className="h-9 w-fit px-4 rounded-lg hover:bg-background/80 dark:border-border dark:bg-background dark:hover:bg-background/80"
          >
            Add role
          </Button>
        </div>
        <div className="flex flex-col">
          {experienceList.map((role, index) => (
            <Fragment key={role.id}>
              {index > 0 && <Separator />}
              <div className="flex items-start justify-between px-5 py-4">
                <div className="flex items-start gap-2">
                  <div
                    className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${swatch[role.color]}`}
                  >
                    <span className="text-base font-medium">
                      {role.initial}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {role.role}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {role.company}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {role.description}
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  onClick={() => handleEditRole(role)}
                  className="h-9 px-4 rounded-lg cursor-pointer"
                >
                  Edit
                </Button>
              </div>
            </Fragment>
          ))}
        </div>
        <Button
          type="button"
          variant="ghost"
          className="h-auto w-full justify-center gap-2 rounded-t-none rounded-b-xl bg-muted px-6 py-4 text-sm font-medium text-foreground hover:bg-muted/80"
        >
          Add another role
          <Plus className="size-4" />
        </Button>
      </div>
    </div>
  );
};

export default ExperienceTab;
