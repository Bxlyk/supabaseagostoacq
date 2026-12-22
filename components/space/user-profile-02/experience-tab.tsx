"use client";

import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/components/ui/toast";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { SectionHeader } from "@/components/space/user-profile-02/shared";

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

  const handleBrowseOpenRoles = () => {
    toast.info("Browsing open roles is not wired up in this demo");
  };

  const handleEditRole = (role: Experience) => {
    toast.info(`Editing ${role.role} is not wired up in this demo`);
  };

  return (
    <div className="w-full bg-card">
      <div className="grid grid-cols-2">
        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className={cn(
              "flex flex-col gap-0.5 border-border p-5",
              index < 2 && "border-b",
              index % 2 === 1 && "border-l",
            )}
          >
            <p className="text-2xl font-medium tracking-tight text-foreground">
              {stat.value}
            </p>
            <p className="text-sm text-muted-foreground">{stat.label}</p>
          </div>
        ))}
      </div>

      <Separator />

      <div className="w-full">
        <div className="flex flex-col gap-3 px-5 pt-5 sm:px-6 pb-5 sm:pt-6 sm:flex-row sm:items-center sm:gap-5">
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
          className="h-auto w-full justify-center gap-2 rounded-none bg-muted px-6 py-4 text-sm font-medium text-foreground hover:bg-muted/80"
        >
          {showMoreApplications
            ? "Show fewer applications"
            : `See ${earlierApplications.length} earlier applications`}
          <ChevronDown
            className={`size-4 transition-transform ${showMoreApplications ? "rotate-180" : ""}`}
          />
        </Button>
      </div>

      <Separator />

      <div className="w-full">
        <div className="flex flex-col gap-3 px-5 pt-5 sm:px-6 pb-5 sm:pt-6 sm:flex-row sm:items-center sm:gap-5">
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
        <div className="flex flex-col px-5 py-4">
          {experienceList.map((role, index) => {
            const isLast = index === experienceList.length - 1;
            return (
              <div key={role.id} className="flex items-start gap-3">
                <div
                  className={cn(
                    "flex flex-col items-center gap-2 self-stretch",
                    !isLast && "pb-2",
                  )}
                >
                  <div
                    className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${swatch[role.color]}`}
                  >
                    <span className="text-base font-medium">
                      {role.initial}
                    </span>
                  </div>
                  {!isLast && <div className="w-px flex-1 bg-border" />}
                </div>
                <div
                  className={cn(
                    "flex min-w-0 flex-1 flex-col",
                    !isLast && "pb-6",
                  )}
                >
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
                <Button
                  variant="ghost"
                  onClick={() => handleEditRole(role)}
                  className="h-8 px-3 rounded-lg cursor-pointer"
                >
                  Edit
                </Button>
              </div>
            );
          })}
        </div>
        <Button
          type="button"
          variant="ghost"
          className="h-auto w-full justify-center gap-2 rounded-none bg-muted px-6 py-4 text-sm font-medium text-foreground hover:bg-muted/80"
        >
          Add another role
          <Plus className="size-4" />
        </Button>
      </div>
    </div>
  );
};

export default ExperienceTab;
