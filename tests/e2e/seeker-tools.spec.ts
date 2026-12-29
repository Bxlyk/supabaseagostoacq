import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { signInAs, visit } from "./helpers";

test("seeker exports a resume PDF", async ({ page }) => {
  await signInAs(page, "seeker");
  await page.goto("/app/resumes");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.pdf$/);
  const body = (await readFile(await download.path())).toString("latin1");
  expect(body.startsWith("%PDF-")).toBe(true);
  expect(body).toContain("Daniel Kim");
});

test("seeker runs a mock interview", async ({ page }) => {
  await signInAs(page, "seeker");
  await visit(page, "/app/practice", "Practice");
  const allowance = page.getByText(/left this month/);
  const left = (await allowance.count()) ? await allowance.textContent() : null;
  if (left?.startsWith("0 ")) {
    // The free plan allows one session a month; later runs reopen the existing one.
    await page.locator('a[href^="/app/practice/interviews/"]').first().click();
    await expect(page).toHaveURL(/\/app\/practice\/interviews\//);
    return;
  }
  await page.getByLabel("Questions").selectOption("3");
  await page.getByRole("button", { name: "Start interview" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Question 1 of 3" })).toBeVisible();
  await page.getByLabel("Your answer").fill("I led a team of six and cut picking errors by 20% in one quarter.");
  await page.getByRole("button", { name: "Save & next" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Question 2 of 3" })).toBeVisible();
  await page.getByRole("button", { name: "End session" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Your feedback" })).toBeVisible();
  await expect(page.getByText("Answer locked").first()).toBeVisible();
  await expect(page.getByLabel("Your answer")).toHaveCount(0);
});
