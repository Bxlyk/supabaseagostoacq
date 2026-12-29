import { expect, test } from "@playwright/test";
import { signInAs, visit } from "./helpers";

test("staff opens job orders and re-runs matching", async ({ page }) => {
  await signInAs(page, "staff");
  await visit(page, "/staff/job-orders", "Job orders");
  await page.getByRole("table").getByRole("link", { name: /^Open / }).first().click();
  await expect(page).toHaveURL(/\/staff\/job-orders\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Applicants" })).toBeVisible();
  const match = page.getByRole("button", { name: "Re-run matching" });
  if (await match.isEnabled()) {
    await match.click();
    await expect(page.getByText(/seekers matched/)).toBeVisible();
  }
  await visit(page, new URL(page.url()).pathname, /.+/);
});

test("staff works the pipeline and reviews", async ({ page }) => {
  await signInAs(page, "staff");
  await visit(page, "/staff/pipeline", "Pipeline");
  await page.locator('a[href^="/staff/pipeline/"]').first().click();
  await expect(page).toHaveURL(/\/staff\/pipeline\/[0-9a-f-]{36}$/);
  await page.getByRole("tab", { name: "Notes" }).click();
  const note = `Checked ${Date.now()}`;
  await page.getByRole("textbox", { name: "Notes" }).fill(note);
  await page.getByRole("button", { name: "Save notes" }).click();
  await expect(page.getByText("Notes saved.")).toBeVisible();
  await page.getByRole("tab", { name: "Redacted resume" }).click();
  await expect(page.getByLabel("Redacted text")).toBeVisible();
  await visit(page, new URL(page.url()).pathname, /.+/);
  await visit(page, "/staff/reviews", "Employer reviews");
  await page.getByRole("link", { name: /^Open review for / }).first().click();
  await expect(page).toHaveURL(/\/staff\/reviews\/[0-9a-f-]{36}$/);
  await expect(page.getByText("Recruiter note")).toBeVisible();
});
