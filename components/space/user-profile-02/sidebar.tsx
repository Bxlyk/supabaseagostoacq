"use client";

import { useState, type KeyboardEvent } from "react";
import { toast } from "@/components/ui/toast";
import { CheckCircle2, Eye, Link, PenLine, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LabelValueCard } from "@/components/space/user-profile-02/shared";

const identity = {
  avatar: "https://images.shadcnspace.com/assets/profiles/albert-1.webp",
  name: "Adrian Vale",
  role: "Product Designer",
  availability: "Available from 1 March · 4 weeks notice",
};

const initialSkills = [
  "Product design",
  "Design systems",
  "Prototyping",
  "User research",
  "Figma",
];

const initialPositionTypes = ["Remote", "Full-time", "Contract"];

const metaRows = [
  { label: "Location", value: "Manchester, United Kingdom" },
  { label: "Time zone", value: "UTC+1 (BST)" },
  { label: "Open to offers", value: "Actively looking" },
];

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

export function ChipGroup({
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
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>
      <div className="flex flex-wrap gap-1.5">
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

const ProfileSidebar = () => {
  const [skills, setSkills] = useState<string[]>(initialSkills);
  const [positionTypes, setPositionTypes] =
    useState<string[]>(initialPositionTypes);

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

  return (
    <div className="w-full shrink-0 lg:w-92">
      <div className="overflow-hidden rounded-xl border border-border bg-card lg:sticky lg:top-6">
        <div className="relative h-24 w-full bg-linear-to-r from-teal-400 via-sky-400 to-blue-500">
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

        <div className="relative flex flex-col gap-5 pt-13 px-5 pb-5">
          <div className="absolute -top-11 left-5 size-22 overflow-hidden rounded-full border-[3px] border-background">
            <img
              src={identity.avatar}
              alt={identity.name}
              className="size-full object-cover"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-medium tracking-tight text-foreground">
                {identity.name}
              </h2>
              <Badge className="h-6 rounded-full bg-blue-500/10 px-3 text-sm text-blue-500">
                {identity.role}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {identity.availability}
            </p>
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

          <div className="flex flex-col gap-3">
            {metaRows.map((row) => (
              <LabelValueCard
                key={row.label}
                label={row.label}
                value={row.value}
              />
            ))}
          </div>
        </div>

        <div className="border-t border-border" />

        <div className="flex flex-col gap-2 p-5">
          <Button
            type="button"
            onClick={handlePreviewProfile}
            className="h-9 w-full rounded-lg cursor-pointer"
          >
            <Eye className="size-4" />
            Preview public profile
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleCopyProfileLink}
            className="h-9 w-full rounded-lg hover:bg-background/80 dark:border-border dark:bg-background dark:hover:bg-background/80 cursor-pointer"
          >
            <Link className="size-4" />
            Copy profile link
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ProfileSidebar;
