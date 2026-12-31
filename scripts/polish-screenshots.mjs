import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const BASE = process.env.POLISH_BASE ?? "http://localhost:3200";
const OUT = process.env.POLISH_OUT ?? "docs/design/polish/before";
const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 900 },
];

function slug(pathname) {
  return pathname.replace(/^\//, "").replaceAll("/", "-") || "root";
}

async function signIn(page, role) {
  await page.goto(`${BASE}/sign-in`, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.getByTestId(`dev-sign-in-${role}`).click();
  await page.waitForURL((url) => !url.pathname.includes("/sign-in"), { timeout: 30_000 });
}

async function hideDevOverlay(page) {
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" }).catch(() => {});
}

async function shot(page, file) {
  await page.waitForTimeout(400);
  await hideDevOverlay(page);
  await page.screenshot({ path: file, fullPage: false });
}

async function visitAndShot(page, route, name, dir) {
  await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.waitForTimeout(800);
  const body = await page.locator("body").innerText();
  if (/Something went wrong|not available yet|Could not load/.test(body)) {
    console.warn("WARN content issue", route);
  }
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(500);
    await shot(page, path.join(dir, `${name}-${vp.name}.png`));
  }
}

async function firstHref(page, from, selector, exclude = []) {
  await page.goto(`${BASE}${from}`, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.waitForTimeout(600);
  const hrefs = await page.locator(selector).evaluateAll((els) =>
    els.map((el) => el.getAttribute("href")).filter(Boolean),
  );
  return hrefs.find((href) => exclude.every((part) => !href.includes(part))) ?? null;
}

async function captureRole(browser, role, staticRoutes, discover) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await signIn(page, role);
  const dir = path.join(process.cwd(), OUT, role);
  await mkdir(dir, { recursive: true });

  for (const route of staticRoutes) {
    const name = slug(route);
    console.log(role, route);
    await visitAndShot(page, route, name, dir);
  }

  for (const item of discover) {
    const href = await firstHref(page, item.from, item.selector, item.exclude ?? []);
    if (!href) {
      console.warn("SKIP missing", role, item.name);
      continue;
    }
    console.log(role, href);
    await visitAndShot(page, href, item.name, dir);
    if (item.extra) {
      for (const extra of item.extra(href)) {
        console.log(role, extra.route);
        await visitAndShot(page, extra.route, extra.name, dir);
      }
    }
  }

  await context.close();
}

const browser = await chromium.launch();
await mkdir(path.join(process.cwd(), OUT), { recursive: true });

await captureRole(
  browser,
  "seeker",
  [
    "/app",
    "/app/jobs",
    "/app/resumes",
    "/app/applications",
    "/app/practice",
    "/app/practice/interviews",
    "/app/plans",
    "/app/cover-letters",
    "/app/networking",
    "/app/assessments",
    "/app/learning",
    "/app/chat",
    "/app/settings",
  ],
  [
    {
      from: "/app/applications",
      selector: 'a[href^="/app/applications/"]',
      name: "app-applications-detail",
    },
    {
      from: "/app/practice",
      selector: 'a[href^="/app/practice/interviews/"]',
      name: "app-practice-interview",
    },
    {
      from: "/app/assessments",
      selector: 'a[href^="/app/assessments/"]',
      name: "app-assessments-detail",
    },
    {
      from: "/app/learning",
      selector: 'a[href^="/app/learning/"]',
      name: "app-learning-detail",
    },
  ],
);

await captureRole(
  browser,
  "client",
  [
    "/employer",
    "/employer/jobs",
    "/employer/jobs/new",
    "/employer/candidates",
    "/employer/invoices",
    "/employer/timesheets",
    "/employer/messages",
    "/employer/interviews",
    "/employer/settings",
  ],
  [
    {
      from: "/employer/jobs",
      selector: 'a[href^="/employer/jobs/"]',
      exclude: ["/new"],
      name: "employer-jobs-detail",
      extra: (href) => [{ route: `${href}/edit`, name: "employer-jobs-edit" }],
    },
  ],
);

await captureRole(
  browser,
  "staff",
  [
    "/staff",
    "/staff/job-orders",
    "/staff/pipeline",
    "/staff/reviews",
    "/staff/interviews",
    "/staff/messages",
    "/staff/timesheets",
    "/staff/invoices",
    "/staff/tasks",
    "/staff/assessments",
    "/staff/learning",
    "/staff/coaching",
    "/staff/settings",
  ],
  [
    { from: "/staff/job-orders", selector: 'a[href^="/staff/job-orders/"]', name: "staff-job-orders-detail" },
    { from: "/staff/pipeline", selector: 'a[href^="/staff/pipeline/"]', name: "staff-pipeline-detail" },
    { from: "/staff/reviews", selector: 'a[href^="/staff/reviews/"]', name: "staff-reviews-detail" },
    { from: "/staff/messages", selector: 'main a[href^="/staff/messages/"]', name: "staff-messages-detail" },
    { from: "/staff/invoices", selector: 'a[href^="/staff/invoices/"]', name: "staff-invoices-detail" },
    { from: "/staff/tasks", selector: 'a[href^="/staff/tasks/"]', name: "staff-tasks-detail" },
    { from: "/staff/assessments", selector: 'a[href^="/staff/assessments/"]', name: "staff-assessments-detail" },
    { from: "/staff/pipeline", selector: 'a[href^="/staff/people/"]', name: "staff-people-detail" },
  ],
);

await captureRole(
  browser,
  "admin",
  ["/admin", "/admin/reports", "/admin/users", "/admin/hires"],
  [
    { from: "/admin/hires", selector: 'a[href^="/staff/placements/"]', name: "admin-placements-detail" },
  ],
);

async function recover(role, steps) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await signIn(page, role);
  const dir = path.join(process.cwd(), OUT, role === "client" ? "client" : role);
  await mkdir(dir, { recursive: true });
  for (const step of steps) {
    try {
      await step(page, dir);
    } catch (error) {
      console.warn("SKIP recover", role, error.message);
    }
  }
  await context.close();
}

await recover("seeker", [
  async (page, dir) => {
    await page.goto(`${BASE}/app/practice`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(600);
    const resume = page.getByRole("link", { name: /Inventory Supervisor/i }).first();
    await resume.waitFor({ timeout: 15000 });
    await resume.click();
    await page.waitForURL(/\/app\/practice\/interviews\//, { timeout: 15000 });
    console.log("seeker", page.url());
    await visitAndShot(page, new URL(page.url()).pathname, "app-practice-interview", dir);
  },
  async (page, dir) => {
    await page.goto(`${BASE}/app/applications`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(600);
    const card = page.getByRole("button", { name: /at /i }).first();
    if (await card.count()) await card.click();
    const history = page.getByRole("link", { name: /History and reminders/i });
    await history.first().waitFor({ timeout: 15000 });
    const href = await history.first().getAttribute("href");
    if (!href) throw new Error("no application history");
    console.log("seeker", href);
    await visitAndShot(page, href, "app-applications-detail", dir);
  },
]);

await recover("staff", [
  async (page, dir) => {
    await page.goto(`${BASE}/staff/invoices`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(800);
    const manage = page.getByRole("link", { name: /Manage invoice/i });
    if (!(await manage.count())) {
      const view = page.getByRole("button", { name: /View INV-/i }).first();
      await view.waitFor({ timeout: 15000 });
      await view.click();
      await manage.first().waitFor({ timeout: 15000 });
    }
    const href = await manage.first().getAttribute("href");
    if (!href) throw new Error("no invoice href");
    console.log("staff", href);
    await visitAndShot(page, href, "staff-invoices-detail", dir);
  },
  async (page, dir) => {
    const href = await firstHref(page, "/staff/pipeline", 'a[href^="/staff/pipeline/"]');
    if (!href) throw new Error("no pipeline detail");
    const people = await firstHref(page, href, 'a[href^="/staff/people/"]');
    if (!people) throw new Error("no people href");
    console.log("staff", people);
    await visitAndShot(page, people, "staff-people-detail", dir);
  },
  async (page, dir) => {
    await page.goto(`${BASE}/staff/job-orders`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(600);
    const orders = await page.locator('a[href^="/staff/job-orders/"]').evaluateAll((els) =>
      [...new Set(els.map((el) => el.getAttribute("href")).filter(Boolean))],
    );
    let placement = null;
    for (const order of orders) {
      placement = await firstHref(page, order, 'a[href^="/staff/placements/"]');
      if (placement) break;
    }
    if (!placement) throw new Error("no placement on job order");
    console.log("staff", placement);
    await visitAndShot(page, placement, "staff-placements-detail", dir);
  },
]);

await browser.close();
console.log("done");
