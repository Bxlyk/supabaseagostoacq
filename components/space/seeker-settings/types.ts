export type SeekerSettingsData = {
  email: string;
  fullName: string;
  phone: string;
  location: string;
  candidateCode: string;
  linkedinUrl: string;
  education: string;
  experienceYears: number | null;
  desiredTitle: string;
  jobTypePreference: string;
  desiredSalaryMin: number | null;
  desiredSalaryMax: number | null;
  skills: string[];
};

export const JOB_TYPE_OPTIONS = ["Full-time", "Part-time", "Contract", "Temp", "Temp-to-hire"] as const;
