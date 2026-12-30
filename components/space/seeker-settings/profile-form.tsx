"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import { saveSeekerProfile, type SettingsFormState } from "@/app/app/settings/actions";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { SectionHeader, TabFooter } from "@/components/space/user-profile-01/shared";
import { ChipGroup } from "@/components/space/user-profile-02/sidebar";
import { JOB_TYPE_OPTIONS, type SeekerSettingsData } from "@/components/space/seeker-settings/types";

const fieldClass = "h-11 lg:h-9 dark:border-border dark:bg-background";

function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function SeekerProfileForm({ data }: { data: SeekerSettingsData }) {
  const [state, formAction, pending] = useActionState<SettingsFormState, FormData>(saveSeekerProfile, {});
  const [skills, setSkills] = useState<string[]>(data.skills);
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    if (state.ok) toast.success("Profile saved");
    if (state.error) toast.error(state.error);
  }, [state]);

  const discard = () => {
    setSkills(data.skills);
    setFormKey((k) => k + 1);
    toast.info("Changes discarded");
  };

  return (
    <form key={formKey} action={formAction}>
      {skills.map((skill) => (
        <input key={skill} type="hidden" name="skills" value={skill} />
      ))}

      <div className="flex flex-col gap-5 p-6">
        <SectionHeader title="Personal info" description="Only you and the Agosto team see these details." />
        <div className="flex flex-col gap-6 sm:flex-row">
          <Field label="Full name" htmlFor="full_name">
            <Input id="full_name" name="full_name" defaultValue={data.fullName} required autoComplete="name" className={fieldClass} />
          </Field>
          <Field label="Email" htmlFor="email" hint="Used to sign in. Contact Bria to change it.">
            <Input id="email" value={data.email} readOnly disabled className={fieldClass} />
          </Field>
        </div>
        <div className="flex flex-col gap-6 sm:flex-row">
          <Field label="Phone" htmlFor="phone">
            <Input id="phone" name="phone" type="tel" defaultValue={data.phone} autoComplete="tel" className={fieldClass} />
          </Field>
          <Field label="Location" htmlFor="location">
            <Input id="location" name="location" defaultValue={data.location} placeholder="City, State" className={fieldClass} />
          </Field>
        </div>
        <Field label="LinkedIn" htmlFor="linkedin_url">
          <Input id="linkedin_url" name="linkedin_url" defaultValue={data.linkedinUrl} placeholder="linkedin.com/in/you" className={fieldClass} />
        </Field>
      </div>

      <Separator />

      <div className="flex flex-col gap-5 p-6">
        <SectionHeader title="Experience" description="Used to match you to roles. Employers never see your name." />
        <div className="flex flex-col gap-6 sm:flex-row">
          <Field label="Years of experience" htmlFor="experience_years">
            <Input
              id="experience_years"
              name="experience_years"
              inputMode="numeric"
              defaultValue={data.experienceYears ?? ""}
              className={fieldClass}
            />
          </Field>
          <Field label="Education" htmlFor="education">
            <Input id="education" name="education" defaultValue={data.education} placeholder="B.S. Business" className={fieldClass} />
          </Field>
        </div>
        <ChipGroup
          label="Skills"
          items={skills}
          onAdd={(value) => setSkills((prev) => [...prev, value])}
          onRemove={(value) => setSkills((prev) => prev.filter((item) => item !== value))}
        />
      </div>

      <Separator />

      <div className="flex flex-col gap-5 border-b border-border p-6">
        <SectionHeader title="What you're looking for" description="Shapes your matched jobs." />
        <div className="flex flex-col gap-6 sm:flex-row">
          <Field label="Target job title" htmlFor="desired_title">
            <Input id="desired_title" name="desired_title" defaultValue={data.desiredTitle} placeholder="Operations Analyst" className={fieldClass} />
          </Field>
          <Field label="Job type" htmlFor="job_type_preference">
            <select
              id="job_type_preference"
              name="job_type_preference"
              defaultValue={data.jobTypePreference}
              className="h-11 rounded-lg border border-input bg-background px-2.5 text-sm lg:h-9"
            >
              <option value="">Any</option>
              {JOB_TYPE_OPTIONS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="flex flex-col gap-6 sm:flex-row">
          <Field label="Minimum salary (USD / year)" htmlFor="desired_salary_min">
            <Input id="desired_salary_min" name="desired_salary_min" inputMode="numeric" defaultValue={data.desiredSalaryMin ?? ""} className={fieldClass} />
          </Field>
          <Field label="Maximum salary (USD / year)" htmlFor="desired_salary_max">
            <Input id="desired_salary_max" name="desired_salary_max" inputMode="numeric" defaultValue={data.desiredSalaryMax ?? ""} className={fieldClass} />
          </Field>
        </div>
      </div>

      <TabFooter note="Changes apply to your next job matches.">
        <Button
          type="button"
          variant="outline"
          onClick={discard}
          className="h-11 cursor-pointer rounded-lg px-4 hover:bg-background/80 lg:h-9 dark:border-border dark:bg-background dark:hover:bg-background/80"
        >
          Discard
        </Button>
        <Button type="submit" disabled={pending} className="h-11 cursor-pointer rounded-lg px-4 hover:bg-primary/80 lg:h-9">
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </TabFooter>
    </form>
  );
}
