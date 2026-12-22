import { Badge } from "@/components/ui/badge";
import { LabelValueCard } from "@/components/space/user-profile-02/shared";
import type { SeekerSettingsData } from "@/components/space/seeker-settings/types";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function payTarget(min: number | null, max: number | null) {
  if (min != null && max != null) return `${money.format(min)} – ${money.format(max)}`;
  if (min != null) return `From ${money.format(min)}`;
  if (max != null) return `Up to ${money.format(max)}`;
  return "Not set";
}

/** Read-only identity card (Space user-profile-02 sidebar), reflecting saved data. */
export function SeekerSettingsSidebar({ data }: { data: SeekerSettingsData }) {
  const metaRows = [
    { label: "Location", value: data.location || "Not set" },
    { label: "Job type", value: data.jobTypePreference || "Not set" },
    { label: "Pay target", value: payTarget(data.desiredSalaryMin, data.desiredSalaryMax) },
  ];

  return (
    <div className="w-full shrink-0 lg:w-92">
      <div className="overflow-hidden rounded-xl border border-border bg-card lg:sticky lg:top-6">
        <div className="relative h-24 w-full bg-linear-to-r from-mint via-sky-400 to-brand" />

        <div className="relative flex flex-col gap-5 px-5 pt-13 pb-5">
          <div className="absolute -top-11 left-5 flex size-22 items-center justify-center overflow-hidden rounded-full border-[3px] border-background bg-ink text-2xl font-medium text-white">
            {initials(data.fullName || data.email)}
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-medium tracking-tight text-foreground">{data.fullName || "Your name"}</h2>
              {data.desiredTitle && (
                <Badge className="h-6 rounded-full bg-brand/10 px-3 text-sm text-brand">{data.desiredTitle}</Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              Employers see you as <span className="num font-medium text-foreground">{data.candidateCode}</span>, never by name.
            </p>
          </div>

          {data.skills.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {data.skills.map((skill) => (
                <Badge
                  key={skill}
                  variant="outline"
                  className="h-auto rounded-lg border-border bg-muted px-3 py-1.5 text-sm font-normal text-foreground"
                >
                  {skill}
                </Badge>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-3">
            {metaRows.map((row) => (
              <LabelValueCard key={row.label} label={row.label} value={row.value} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
