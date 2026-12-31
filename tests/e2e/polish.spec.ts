import { expect, test } from "@playwright/test";
import { signInAs } from "./helpers";

test("practice tools stay on one phone row", async ({ page }) => {
  await signInAs(page, "seeker");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/app/practice");
  await expect(page.getByRole("heading", { level: 1, name: "Practice" })).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Practice tools" });
  const labels = ["Mock interview", "Assessments", "Cover letters", "Networking", "Learning hub"];
  const tops: number[] = [];
  for (const label of labels) {
    const link = nav.getByRole("link", { name: label });
    await expect(link).toBeVisible();
    const box = await link.boundingBox();
    expect(box, `${label} is on screen or reachable`).toBeTruthy();
    tops.push(box!.y);
    expect(box!.height).toBeGreaterThanOrEqual(40);
  }
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(4);

  await nav.getByRole("link", { name: "Learning hub" }).scrollIntoViewIfNeeded();
  await expect(nav.getByRole("link", { name: "Learning hub" })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  for (const [route, label] of [
    ["/app/practice", "Mock interview"],
    ["/app/cover-letters", "Cover letters"],
    ["/app/networking", "Networking"],
    ["/app/learning", "Learning hub"],
  ] as const) {
    await page.goto(route);
    const current = nav.getByRole("link", { name: label });
    await expect(current).toBeVisible();
    await expect.poll(async () => {
      const box = await current.boundingBox();
      if (!box) return false;
      return box.x >= 8 && box.x + box.width <= 382;
    }).toBe(true);
  }
});

test("seeker jobs search shows an empty state with a next action", async ({ page }) => {
  await signInAs(page, "seeker");
  await page.goto("/app/jobs");
  await page.getByRole("searchbox", { name: "Search open roles" }).fill("zzzxnomatch");
  await expect(page.getByText('No matches for "zzzxnomatch"')).toBeVisible();
  await page.getByRole("button", { name: "Reset search" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Jobs for you" })).toBeVisible();
  await expect(page.getByText("Warehouse Lead").first()).toBeVisible();
});

test("staff phone shell opens the drawer and job-order cards", async ({ page }) => {
  await signInAs(page, "staff");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/staff");
  await expect(page.getByRole("heading", { level: 2, name: /^Good (Morning|Afternoon|Evening|Night), / })).toBeVisible();
  await page.getByRole("button", { name: "Toggle Sidebar" }).click();
  await expect(page.getByRole("link", { name: "Job orders" })).toBeVisible();
  await page.getByRole("link", { name: "Job orders" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Job orders" })).toBeVisible();
  await expect(page.locator("[data-mobile='true']")).toHaveCount(0);
  await expect(page.locator("article").first()).toBeVisible();
  await expect(page.getByRole("table")).toBeHidden();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test("admin users and invoices show empty filter states", async ({ page }) => {
  await signInAs(page, "admin");
  await page.goto("/admin/users");
  await page.getByRole("searchbox", { name: "Search users" }).fill("zzzxnomatch");
  await expect(page.getByRole("cell", { name: "No users match." })).toBeVisible();

  await page.goto("/staff/invoices");
  await page.getByLabel("Search invoices").fill("zzzxnomatch");
  await expect(page.getByRole("cell", { name: "No matching invoices." })).toBeVisible();
});
