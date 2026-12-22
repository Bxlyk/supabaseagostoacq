export type BackOfficeRole = "staff" | "admin";

export type ShellUser = {
  fullName: string;
  email: string;
  role: BackOfficeRole;
  avatarUrl: string | null;
};

export type ShellNotification = {
  id: string;
  title: string;
  body: string | null;
  type: string | null;
  link: string | null;
  createdAt: string;
  isRead: boolean;
};

/** Applicant waiting for Bria to submit them to the employer (or decline). */
export type PendingApplicant = {
  applicationId: string;
  name: string;
  initials: string;
  avatarUrl: string | null;
  jobTitle: string;
  company: string;
  appliedAt: string | null;
};

export type PipelineSplit = { inReview: number; interviewing: number; offer: number; hired: number };

export type InvoiceRun = {
  monthLabel: string;
  invoiceCount: number;
  paidCount: number;
  overdueCount: number;
  placementFees: number;
  timesheets: number;
  other: number;
  total: number;
  daysToNextDue: number | null;
};

export type InterviewItem = {
  id: string;
  title: string;
  candidate: string;
  format: string;
  scheduledAt: string;
  durationMinutes: number;
  link: string | null;
};

export type JobTypeSplit = { fullTime: number; tempContract: number; other: number; openOrders: number };

export type ClientFill = { clientId: string; company: string; openRoles: number; fillRate: number };

export type ScheduleEvent = {
  id: string;
  kind: "interview" | "start";
  title: string;
  note: string;
  start: string;
  end: string;
  people: string[];
};

export type SchedulableApplication = { applicationId: string; label: string };

export type BackOfficeHomeData = {
  firstName: string;
  seekers: number;
  hiresThisMonth: number;
  openRoles: number;
  pipeline: PipelineSplit;
  pendingApplicants: PendingApplicant[];
  avgDaysToFill: number | null;
  feesThisMonth: number;
  feesChangePct: number | null;
  invoiceRun: InvoiceRun;
  interviewsToday: InterviewItem[];
  jobTypes: JobTypeSplit;
  /** Message counts by [hour row 0 = 2pm .. 6 = 8am][weekday 0 = Sun]. */
  chatActivity: number[][];
  messagesLast28Days: number;
  clients: ClientFill[];
  weekStart: string;
  /** 0 = Sunday, in business time. */
  todayIndex: number;
  schedule: ScheduleEvent[];
  schedulable: SchedulableApplication[];
};
