import { JOB_TYPES, PAY_PERIODS, URGENCIES, isDate, isMoney, isNumberIn, isObject, oneOf, stringList, text } from "@/lib/actions/validate";

export type JobOrderInput = {
  title: string;
  jobType: string;
  openings: number;
  payMin?: number | null;
  payMax?: number | null;
  payPeriod?: string | null;
  startDate?: string | null;
  location?: string | null;
  requirements?: string | null;
  description?: string | null;
  requiredSkills?: string[];
  urgency?: string | null;
};

export type JobOrderColumns = {
  title: string;
  job_type: (typeof JOB_TYPES)[number];
  openings: number;
  pay_min: number | null;
  pay_max: number | null;
  pay_period: (typeof PAY_PERIODS)[number] | null;
  start_date: string | null;
  location: string | null;
  requirements: string | null;
  description: string | null;
  required_skills: string[];
  urgency: (typeof URGENCIES)[number];
};

/** Validates a job order form for employers and staff. Returns the columns or a message. */
export function parseJobOrder(input: JobOrderInput): JobOrderColumns | string {
  if (!isObject(input)) return "Fill in the job order.";
  const title = text(input.title, 200);
  if (!title || title.length < 2) return "Add a job title.";
  if (!oneOf(JOB_TYPES, input.jobType)) return "Pick a job type.";
  if (!isNumberIn(input.openings, 1, 500)) return "Openings must be between 1 and 500.";
  const payMin = input.payMin ?? null;
  const payMax = input.payMax ?? null;
  if ((payMin != null && !isMoney(payMin)) || (payMax != null && !isMoney(payMax))) return "Pay must be a positive number.";
  if (payMin != null && payMax != null && payMin > payMax) return "Minimum pay can't be more than maximum pay.";
  const payPeriod = input.payPeriod || null;
  if (payPeriod != null && !oneOf(PAY_PERIODS, payPeriod)) return "Pick hour, week, month or year.";
  if ((payMin != null || payMax != null) && payPeriod == null) return "Pick a pay period.";
  const startDate = text(input.startDate, 20);
  if (startDate && !isDate(startDate)) return "Pick a start date.";
  const urgency = input.urgency || "normal";
  if (!oneOf(URGENCIES, urgency)) return "Pick an urgency.";
  const skills = stringList(input.requiredSkills, 60, 41);
  if (skills.length > 40) return "Up to 40 skills.";
  return {
    title,
    job_type: input.jobType,
    openings: Math.round(input.openings),
    pay_min: payMin,
    pay_max: payMax,
    pay_period: payPeriod,
    start_date: startDate,
    location: text(input.location, 200),
    requirements: text(input.requirements, 20000),
    description: text(input.description, 20000),
    required_skills: skills,
    urgency,
  };
}
