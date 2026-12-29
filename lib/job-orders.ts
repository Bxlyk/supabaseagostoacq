export const JOB_ORDER_STAGES = ["received", "sourcing", "interviewing", "filled"] as const;
export const OPEN_JOB_ORDER_STATUSES = ["received", "sourcing", "interviewing"];
export const JOB_TYPES = ["Full-time", "Part-time", "Contract", "Temp", "Temp-to-hire"] as const;
export const PAY_PERIODS = ["hour", "week", "month", "year"] as const;
export const URGENCIES = ["low", "normal", "urgent"] as const;

export function isOpenJobOrder(status: string | null | undefined) {
  return OPEN_JOB_ORDER_STATUSES.includes(status ?? "");
}
