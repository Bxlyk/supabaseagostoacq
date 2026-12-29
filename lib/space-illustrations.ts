const CDN = "https://images.shadcnspace.com/assets";

/** Shadcn Space CDN art used by promoted blocks. */
export const SPACE_ART = {
  employees: `${CDN}/statistics/employees.svg`,
  clients: `${CDN}/statistics/clients.svg`,
  projects: `${CDN}/statistics/projects.svg`,
  events: `${CDN}/statistics/events.svg`,
  payroll: `${CDN}/statistics/payroll.svg`,
  reports: `${CDN}/statistics/reports.svg`,
  welcome: `${CDN}/backgrounds/make-social-media.png`,
  bag: `${CDN}/widgets/icon-office-bag.svg`,
  bank: `${CDN}/widgets/icon-bank.svg`,
  chart: `${CDN}/widgets/icon-pie-chart.svg`,
  course: `${CDN}/blog/blog-img12.jpg`,
} as const;

export type SpaceArt = keyof typeof SPACE_ART;
