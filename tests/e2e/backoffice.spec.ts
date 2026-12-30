import { expect, test } from "@playwright/test";
import { deleteE2eChatMessage, signInAs, visit } from "./helpers";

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
  try {
    await page.getByRole("textbox", { name: "Message" }).fill(body);
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText(body, { exact: true })).toBeVisible();
    const picker = page.getByRole("combobox", { name: "Assignee" });
    await expect(picker).not.toHaveText("Unassigned");
    await picker.click();
    await page.getByRole("option", { name: "Unassigned" }).click();
    await expect(page.getByText("Conversation unassigned.")).toBeVisible();
  } finally {
    await deleteE2eChatMessage(body);
  }
});

test("staff manages timesheets, invoices, tasks and assessments", async ({ page }) => {
  await signInAs(page, "staff");
  await visit(page, "/staff/timesheets", "Timesheets");
  await page.getByRole("button", { name: "Log hours" }).click();
  await page.getByLabel("Week of", { exact: true }).fill("2025-01-08");
  await expect(page.getByLabel("Week of", { exact: true })).toHaveValue("2025-01-06");
  await page.getByLabel("Hours", { exact: true }).fill("12");
  await page.getByRole("button", { name: "Save as draft" }).click();
  await expect(page.getByText("Draft saved.")).toBeVisible();
  await visit(page, "/staff/invoices", "Invoices");
  await page.getByRole("button", { name: /^View / }).first().click();
  await expect(page.getByRole("dialog").getByText("Client")).toBeVisible();

  await visit(page, "/staff/tasks", "Tasks");
  const title = `Call back ${Date.now()}`;
  await page.getByRole("button", { name: "New task" }).click();
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Create task" }).click();
  await page.getByRole("link", { name: new RegExp(title) }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await page.getByRole("button", { name: "Cancelled" }).click();
  await expect(page.getByText("Task updated.")).toBeVisible();
  await visit(page, new URL(page.url()).pathname, title);

  await visit(page, "/staff/assessments", "Assessments");
  await page.getByRole("button", { name: "Edit" }).first().click();
  await page.getByRole("button", { name: "Save question" }).click();
  await expect(page.getByText("Question saved.")).toBeVisible();
  const attempt = page.locator('a[href^="/staff/assessments/"]').first();
  if (await attempt.count()) await visit(page, (await attempt.getAttribute("href"))!, /.+/);
});

test("admin browses reports and exports CSV", async ({ page }) => {
  await signInAs(page, "admin");
  await visit(page, "/admin/reports", "Reports");
  for (const area of ["job-orders", "employers", "seekers", "ai", "revenue"]) {
    const r = await page.request.get(`/admin/reports?area=${area}`);
    expect(await r.text()).not.toContain("Could not load every report");
  }
  await visit(page, "/admin/reports?area=chat", "Reports");
  await page.getByRole("button", { name: "All time" }).click();
  await expect(page).toHaveURL(/from=all/);
  await page.getByRole("link", { name: /New seekers/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Job seekers" })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Export Job seekers CSV" }).click();
  expect((await download).suggestedFilename()).toBe("seekers_detail_all.csv");
  const res = await page.request.get("/admin/reports/csv?report=placements_detail");
  expect(await res.text()).toMatch(/^Hired,Candidate,Code/);
});

test("admin opens user management", async ({ page }) => {
  await signInAs(page, "admin");
  await visit(page, "/admin/users", "Users");
  await page.getByRole("searchbox", { name: "Search users" }).fill("hana");
  await page.getByRole("button", { name: /^Change role for / }).first().click();
  await page.getByRole("dialog").getByLabel("Role").selectOption("staff");
  await expect(page.getByText(/recruiting back office/)).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("staff schedules coaching", async ({ page }) => {
  await signInAs(page, "staff");
  await visit(page, "/staff/coaching", "Coaching");
  await page.getByRole("button", { name: /^Schedule coaching for / }).first().click();
  await page.getByLabel("Date and time (CT)").fill(new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10) + "T11:00");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Coaching scheduled.")).toBeVisible();
});

test("staff edits learning content", async ({ page }) => {
  await signInAs(page, "staff");
  await visit(page, "/staff/learning", "Learning content");
  await page.getByRole("button", { name: "Edit Answering with STAR" }).click();
  await page.getByRole("button", { name: "Save content" }).click();
  await expect(page.getByText("Content saved.")).toBeVisible();
});
