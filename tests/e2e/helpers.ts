import { expect, type Page } from "@playwright/test";

export type Role = "admin" | "staff" | "client" | "seeker";

export async function signInAs(page: Page, role: Role) {
  await page.goto("/sign-in");
  await page.getByTestId(`dev-sign-in-${role}`).click();
  await expect(page).not.toHaveURL(/\/sign-in/);
}

/** Opens a route and checks it rendered without an error or horizontal overflow on a phone. */
export async function visit(page: Page, path: string, heading: string | RegExp) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  await expect(page.getByText(/Something went wrong|not available yet|Could not load/)).toHaveCount(0);
  const desktop = page.viewportSize();
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, `${path} overflows on a phone`).toBeLessThanOrEqual(1);
  if (desktop) await page.setViewportSize(desktop);
}
