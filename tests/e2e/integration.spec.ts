import { expect, test } from "@playwright/test";
import { signInAs, visit } from "./helpers";

test("seeker links a hand-written letter and writes outreach", async ({ page }) => {
  await signInAs(page, "seeker");
  await visit(page, "/app/cover-letters", "Cover letters");
  await page.getByRole("button", { name: "New letter" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Job", { exact: true }).selectOption({ index: 0 });
  await dialog.getByRole("button", { name: "Write my own" }).click();
  await expect(page.getByText("Letter created.")).toBeVisible();
  await expect(page.getByText(/Linked to an? /)).toBeVisible();
  await page.getByLabel("Linked job").selectOption("");
  await expect(page.getByText("Letter unlinked.")).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Letter deleted.")).toBeVisible();

  await visit(page, "/app/networking", "Networking");
  await page.getByRole("button", { name: "Write my own" }).click();
  await page.getByRole("dialog").getByLabel("Message").fill("Hello from the integration test.");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Draft saved.")).toBeVisible();
  const card = page.getByTestId("outreach").filter({ has: page.locator("textarea", { hasText: "Hello from the integration test." }) });
  await card.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Message deleted.")).toBeVisible();
});

test("seeker scores one mock interview answer", async ({ page }) => {
  await signInAs(page, "seeker");
  await visit(page, "/app/practice", "Practice");
  const links = await page.locator('a[href^="/app/practice/interviews/"]').evaluateAll((all) => [...new Set(all.map((a) => a.getAttribute("href")!))]);
  for (const href of links) {
    await page.goto(href);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const score = page.getByRole("button", { name: "Score this answer" });
    if (!(await score.count())) continue;
    await page.getByLabel("Your answer").fill("I trained four new pickers and cut errors by 15% in two months.");
    await score.click();
    await expect(page.getByText(/Answer scored \d+%/)).toBeVisible();
    await expect(page.getByLabel("Your answer")).toBeDisabled();
    await expect(page.getByText("Answer locked")).toBeVisible();
    return;
  }
  test.skip(true, "No open practice answer left.");
});

test("seeker opens application history and manages a share link", async ({ page }) => {
  await signInAs(page, "seeker");
  await page.goto("/app/applications");
  await expect(page.getByRole("heading", { level: 1, name: "Applications" })).toBeVisible();
  await page.locator('[data-slot="card"][role="button"]').first().click();
  await page.getByRole("link", { name: "History and reminders" }).click();
  await expect(page.getByRole("heading", { name: "Status history" })).toBeVisible();
  await visit(page, new URL(page.url()).pathname, /.+/);

  await visit(page, "/app/resumes", "Resume");
  const links = page.locator('a[href^="/r/"]');
  const before = await links.count();
  await page.getByRole("button", { name: "New share link" }).click();
  await page.getByRole("button", { name: "Create link" }).click();
  await expect(links).toHaveCount(before + 1);
  await page.getByRole("button", { name: "Change expiry" }).first().click();
  await page.getByLabel("Keep active for").selectOption("90");
  await page.getByRole("button", { name: "Save expiry" }).click();
  await expect(page.getByText(/Link now expires/)).toBeVisible();
  await page.getByRole("button", { name: "Delete link" }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete link" }).click();
  await expect(page.getByText("Link deleted.")).toBeVisible();
});

test("employer opens the redacted resume file and saves the company profile", async ({ page }) => {
  await signInAs(page, "client");
  await visit(page, "/employer/candidates", "Candidates to review");
  const filters = await page.locator('a[href^="/employer/candidates?job="]').evaluateAll((all) => all.map((a) => a.getAttribute("href")!));
  const get = page.getByRole("button", { name: "Get resume file" });
  for (const href of filters) {
    if (await get.count()) break;
    await page.goto(href);
    await expect(page.getByRole("heading", { level: 1, name: "Candidates to review" })).toBeVisible();
  }
  if (await get.count()) {
    await get.click();
    const open = page.getByRole("link", { name: "Open resume file" });
    await expect(open).toHaveAttribute("href", /^blob:/);
  }

  await visit(page, "/employer/settings", "Settings");
  await page.getByRole("button", { name: "Save company profile" }).click();
  await expect(page.getByText("Company profile saved.")).toBeVisible();
});

test("staff edits a job order and opens an employer profile", async ({ page }) => {
  await signInAs(page, "staff");
  await visit(page, "/staff/job-orders", "Job orders");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /CSV/ }).click();
  expect((await download).suggestedFilename()).toMatch(/\.csv$/);
  await page.getByRole("button", { name: "New job order" }).click();
  await expect(page.getByRole("dialog").getByLabel("Employer")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("table").getByRole("link", { name: /^Open / }).first().click();
  await page.getByRole("button", { name: "Edit job order" }).click();
  await page.getByRole("button", { name: "Save job order" }).click();
  await expect(page.getByText("Job order saved.")).toBeVisible();

  const profile = await page.locator('a[href^="/staff/people/"]').first().getAttribute("href");
  await visit(page, profile!, /.+/);
  await expect(page.getByRole("combobox", { name: "Account recruiter" })).toBeVisible();
  await page.getByRole("button", { name: /(Open|Start) conversation/ }).click();
  await expect(page).toHaveURL(/\/staff\/messages\/[0-9a-f-]{36}$/);
});

test("staff starts a conversation and edits a task", async ({ page }) => {
  await signInAs(page, "staff");
  await visit(page, "/staff/messages", "Messages");
  await page.getByRole("button", { name: "New conversation" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("listbox", { name: "Job seeker" }).getByRole("option").first().click();
  await dialog.getByRole("button", { name: "Open conversation" }).click();
  await expect(page).toHaveURL(/\/staff\/messages\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("link", { name: "Profile" })).toBeVisible();

  await visit(page, "/staff/tasks", "Tasks");
  const title = `Edit me ${Date.now()}`;
  await page.getByRole("button", { name: "New task" }).click();
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Create task" }).click();
  await page.getByRole("link", { name: new RegExp(title) }).click();
  await page.getByRole("button", { name: "Edit task" }).click();
  await page.getByLabel("Title").fill(`${title} again`);
  await page.getByLabel("Priority").selectOption("high");
  await page.getByRole("button", { name: "Save task" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `${title} again` })).toBeVisible();
  await page.getByRole("button", { name: "Delete task" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/staff\/tasks$/);
});

test("admin manages an invoice and placement rates", async ({ page }) => {
  await signInAs(page, "admin");
  await visit(page, "/staff/invoices", "Invoices");
  await page.getByRole("button", { name: "New invoice" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Description").fill("Integration test invoice");
  await dialog.getByLabel("Item").fill("Consulting");
  await dialog.getByLabel("Quantity").fill("2");
  await dialog.getByLabel("Unit price ($)").fill("150");
  await dialog.getByRole("button", { name: "Create draft" }).click();
  await expect(page).toHaveURL(/\/staff\/invoices\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "$300" })).toBeVisible();
  await page.getByRole("button", { name: "Edit invoice" }).click();
  await page.getByRole("dialog").getByLabel("Quantity").fill("3");
  await page.getByRole("button", { name: "Save invoice" }).click();
  await expect(page.getByRole("heading", { name: "$450" })).toBeVisible();
  await visit(page, new URL(page.url()).pathname, /^Invoice /);
  await page.getByRole("button", { name: "Cancel invoice" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancel invoice" }).click();
  await expect(page.getByText("Invoice cancelled.")).toBeVisible();
  await page.getByRole("button", { name: "Delete invoice" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/staff\/invoices$/);

  await visit(page, "/admin/hires", "Mark as hired");
  const placement = await page.locator('a[href^="/staff/placements/"]').first().getAttribute("href");
  await visit(page, placement!, /.+/);
  await page.getByRole("button", { name: "Edit rates" }).click();
  const pay = page.getByRole("dialog").getByLabel("Pay rate ($)");
  if (!(await pay.inputValue())) await pay.fill("20");
  await page.getByRole("button", { name: "Save rates" }).click();
  await expect(page.getByText("Rates saved.")).toBeVisible();
});

test("admin manages coaching packages and learning content", async ({ page }) => {
  await signInAs(page, "admin");
  await visit(page, "/staff/coaching", "Coaching");
  const name = `Test package ${Date.now()}`;
  await page.getByRole("button", { name: "New package" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill(name);
  await dialog.getByLabel("Price ($)").fill("99");
  await dialog.getByRole("button", { name: "Save package" }).click();
  await expect(page.getByText("Package saved.")).toBeVisible();
  await page.getByRole("button", { name: `Delete ${name}` }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Package deleted.")).toBeVisible();

  await visit(page, "/staff/learning", "Learning content");
  await page.getByRole("button", { name: "Unpublish Answering with STAR" }).click();
  await expect(page.getByText("Content unpublished.")).toBeVisible();
  await page.getByRole("button", { name: "Publish Answering with STAR", exact: true }).click();
  await expect(page.getByText("Content published.")).toBeVisible();
});

test("admin sees account access controls and summary reports", async ({ page }) => {
  await signInAs(page, "admin");
  await visit(page, "/admin/users", "Users");
  await page.getByRole("button", { name: "Invite staff" }).click();
  await expect(page.getByRole("dialog").getByLabel("Email")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("searchbox", { name: "Search users" }).fill("hana");
  await page.getByRole("button", { name: /^Deactivate / }).first().click();
  await expect(page.getByText(/signed out everywhere/)).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Invites and access changes" })).toBeVisible();

  await visit(page, "/admin/reports?area=revenue", "Reports");
  await expect(page.getByRole("heading", { name: "Revenue summary" })).toBeVisible();
  await visit(page, "/admin/reports?area=chat", "Reports");
  await expect(page.getByRole("heading", { name: "Chat summary" })).toBeVisible();
});

test("an incomplete staff invite link explains what to do", async ({ page }) => {
  await page.goto("/auth/invite");
  await expect(page.getByRole("heading", { name: "This invite has expired" })).toBeVisible();
});
