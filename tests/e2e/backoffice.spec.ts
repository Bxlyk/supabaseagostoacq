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
