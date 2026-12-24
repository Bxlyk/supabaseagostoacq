/**
 * Screenshots of built screens at phone (390x844) and desktop (1440x900) size, saved to
 * docs/design/progress/<screen>/. Needs `next dev` running (dev sign-in buttons):
 *
 *   pnpm dev --port 3200
 *   pnpm screenshots s2-home            # one screen
 *   pnpm screenshots                    # every screen
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser } from "@playwright/test";

type Role = "seeker" | "client" | "staff" | "admin";

const SCREENS: Record<string, { role: Role; path: string }> = {
  "s1-shell": { role: "seeker", path: "/app/resume" },
  "s2-home": { role: "seeker", path: "/app" },
  "s3-jobs": { role: "seeker", path: "/app/jobs" },
  "s4-tracker": { role: "seeker", path: "/app/tracker" },
  "s5-resume": { role: "seeker", path: "/app/resume" },
  "s6-chat": { role: "seeker", path: "/app/chat" },
  "s7-practice": { role: "seeker", path: "/app/practice" },
  "s8-plans": { role: "seeker", path: "/app/plans" },
  "e1-dashboard": { role: "client", path: "/employer" },
  "e2-job-orders": { role: "client", path: "/employer/jobs" },
  "e3-new-job-order": { role: "client", path: "/employer/jobs/new" },
  "e4-candidates": { role: "client", path: "/employer/candidates" },
  "e5-invoices": { role: "client", path: "/employer/invoices" },
  "e6-messages": { role: "client", path: "/employer/messages" },
  "b1-job-orders": { role: "staff", path: "/staff/job-orders" },
  "b2-pipeline": { role: "staff", path: "/staff/pipeline" },
  "b3-messages": { role: "staff", path: "/staff/messages" },
  "b4-interviews": { role: "staff", path: "/staff/interviews" },
  "b5-invoices": { role: "staff", path: "/staff/invoices" },
  "b6-reports": { role: "admin", path: "/admin/reports" },
  "b7-users": { role: "admin", path: "/admin/users" },
};

const SIZES = [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 900 },
] as const;

const baseURL = `http://localhost:${process.env.PLAYWRIGHT_PORT ?? 3200}`;

async function capture(browser: Browser, screen: string) {
  const spec = SCREENS[screen];
  if (!spec) throw new Error(`Unknown screen "${screen}". Known: ${Object.keys(SCREENS).join(", ")}`);
  const dir = join("docs", "design", "progress", screen);
  mkdirSync(dir, { recursive: true });

  for (const size of SIZES) {
    const context = await browser.newContext({ baseURL, viewport: { width: size.width, height: size.height } });
    const page = await context.newPage();
    await page.goto("/sign-in");
    await page.getByTestId(`dev-sign-in-${spec.role}`).click();
    await page.waitForURL((url) => !url.pathname.startsWith("/sign-in"), { timeout: 60_000 });
    await page.goto(spec.path);
    await page.waitForLoadState("networkidle");
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
    await page.waitForTimeout(800);
    const file = join(dir, `${screen}-${size.name}.png`);
    await page.screenshot({ path: file, fullPage: true });
    console.log(`saved ${file}`);
    await context.close();
  }
}

const browser = await chromium.launch();
try {
  const wanted = process.argv.slice(2);
  for (const screen of wanted.length ? wanted : Object.keys(SCREENS)) await capture(browser, screen);
} finally {
  await browser.close();
}
