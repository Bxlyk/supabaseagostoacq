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

test("staff schedules and cancels an interview", async ({ page }) => {
  await signInAs(page, "staff");
  await visit(page, "/staff/interviews", "Interviews");
  await page.getByRole("button", { name: "Schedule interview" }).click();
  const day = new Date(Date.now() + (10 + Math.floor(Math.random() * 60)) * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel("Date and time (CT)").fill(`${day}T07:05`);
  await page.getByRole("button", { name: "Schedule", exact: true }).click();
  await expect(page.getByText("Interview scheduled.")).toBeVisible();
  const when = new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  await page.getByRole("row").filter({ hasText: `${when}, 7:05 AM CT` }).getByRole("button", { name: /^Manage interview for / }).click();
  await page.getByRole("button", { name: "Reschedule" }).click();
  await page.getByLabel("Date and time (CT)").fill(`${day}T08:05`);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Interview rescheduled.")).toBeVisible();
  await page.getByRole("row").filter({ hasText: `${when}, 8:05 AM CT` }).getByRole("button", { name: /^Manage interview for / }).click();
  await page.getByRole("button", { name: "Cancel interview" }).click();
  await expect(page.getByText("Interview marked cancelled.")).toBeVisible();
});

test("staff replies to and assigns a conversation", async ({ page }) => {
  await signInAs(page, "staff");
  await visit(page, "/staff/messages", "Messages");
  const href = await page.locator('main a[href^="/staff/messages/"]').first().getAttribute("href");
  await visit(page, href!, "Messages");
  const body = `Following up ${Date.now()}`;
  await page.getByRole("textbox", { name: "Message" }).fill(body);
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText(body, { exact: true })).toBeVisible();
  const picker = page.getByRole("combobox", { name: "Assignee" });
  const current = (await picker.textContent())?.trim();
  await picker.click();
  await page.getByRole("option", { name: current === "Unassigned" ? /Jordan Reyes/ : "Unassigned" }).click();
  await expect(page.getByText(/Conversation (un)?assigned\./)).toBeVisible();
});
