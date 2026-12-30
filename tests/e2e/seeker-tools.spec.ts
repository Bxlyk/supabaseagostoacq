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

test("seeker takes an assessment", async ({ page }) => {
  await signInAs(page, "seeker");
  await visit(page, "/app/assessments", "Assessments");
  const card = page.getByRole("region", { name: "Problem solving" });
  const start = card.getByRole("button", { name: "Start" });
  if (await start.count()) {
    await start.click();
  } else {
    await card.getByRole("link").first().click();
  }
  await expect(page).toHaveURL(/\/app\/assessments\/[0-9a-f-]{36}$/);
  expect(await page.content()).not.toMatch(/correct_choice|rubric/);
  const heading = page.getByRole("heading", { level: 1 });
  if (!(await heading.textContent())?.startsWith("Question")) {
    await expect(heading).toHaveText("Problem solving");
    return;
  }
  for (let i = 0; i < 15; i++) {
    const radio = page.getByRole("radio").first();
    if (await radio.count()) await radio.click();
    else await page.getByLabel("Your answer").fill("I mapped the steps, fixed the handoff and cut delays by a day.");
    const submit = page.getByRole("button", { name: "Submit assessment" });
    if (await submit.count()) {
      await submit.click();
      break;
    }
    const before = await heading.textContent();
    await page.getByRole("button", { name: "Save & next" }).click();
    await expect(heading).not.toHaveText(before ?? "");
    await page.waitForTimeout(400);
  }
  await expect(heading).toHaveText("Problem solving");
  await expect(page.getByText("Your answers")).toBeVisible();
});

test("seeker creates, edits and deletes a cover letter", async ({ page }) => {
  await signInAs(page, "seeker");
  await visit(page, "/app/cover-letters", "Cover letters");
  await page.getByRole("button", { name: "New letter" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Job", { exact: true }).selectOption("");
  await dialog.getByLabel("Job title").fill("E2E Analyst");
  await dialog.getByLabel("Company").fill("Test Co");
  await dialog.getByRole("button", { name: "Write my own" }).click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("E2E Analyst at Test Co");
  await page.getByLabel("Letter", { exact: true }).fill("Dear hiring team, I would love to join.");
  await page.getByRole("button", { name: "Save letter" }).click();
  await expect(page.getByText("Letter saved.")).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Letter deleted.")).toBeVisible();
});

test("seeker adds a contact and sends outreach", async ({ page }) => {
  await signInAs(page, "seeker");
  await visit(page, "/app/networking", "Networking");
  await page.getByRole("button", { name: "Add contact" }).click();
  await page.getByLabel("Name").fill("E2E Contact");
  await page.getByLabel("Company").fill("Test Co");
  await page.getByRole("button", { name: "Save contact" }).click();
  await expect(page.getByRole("heading", { name: "E2E Contact" })).toBeVisible();
  await page.getByRole("button", { name: "Generate" }).click();
  const drafted = page.getByRole("button", { name: "Mark sent" });
  const limited = page.getByRole("alert").filter({ hasText: "limit" });
  await expect(drafted.or(limited)).toBeVisible();
  if (await drafted.count()) {
    await drafted.click();
    await expect(page.getByTestId("follow-up")).not.toHaveText("—");
    await page.getByRole("button", { name: "Delete" }).last().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("Message deleted.")).toBeVisible();
  }
  await page.getByRole("button", { name: "Delete" }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Contact deleted.")).toBeVisible();
});

test("seeker sees plans and manages coaching requests", async ({ page }) => {
  await signInAs(page, "seeker");
  await visit(page, "/app/plans", /You've used \d+ of \d+ free AI rewrites this month|Plans & coaching/);
  await expect(page.getByRole("button", { name: "Upgrade coming soon" })).toBeDisabled();
  const cancel = page.getByRole("button", { name: "Cancel", exact: true });
  if (await cancel.count()) {
    await cancel.first().click();
    await page.getByRole("button", { name: "Cancel session" }).click();
    await expect(page.getByText("Session cancelled.")).toBeVisible();
  }
  await page.getByRole("button", { name: "Request a session" }).first().click();
  await page.getByLabel("What do you want help with?").fill("Interview prep");
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("Coaching request sent.")).toBeVisible();
});

test("seeker shares a resume and receives feedback", async ({ page, browser }) => {
  await signInAs(page, "seeker");
  await visit(page, "/app/resumes", "Resume");
  const shareLinks = page.locator('a[href^="/r/"]');
  const before = await shareLinks.evaluateAll((links) => links.map((l) => l.getAttribute("href")));
  await page.getByRole("button", { name: "New share link" }).click();
  await page.getByRole("button", { name: "Create link" }).click();
  await expect(page.getByText("Share link created.")).toBeVisible();
  await expect(shareLinks).toHaveCount(before.length + 1);
  const after = await shareLinks.evaluateAll((links) => links.map((l) => l.getAttribute("href")));
  const href = after.find((h) => !before.includes(h))!;

  const guest = await browser.newPage({ baseURL: new URL(page.url()).origin });
  await visit(guest, href, /resume/);
  await guest.getByLabel("Your name").fill("Mentor");
  await guest.getByLabel("Comment").fill("Add more numbers.");
  await guest.getByRole("button", { name: "Send comment" }).click();
  await expect(guest.getByText("Comment sent")).toBeVisible();

  await page.reload();
  const link = page.locator("li").filter({ has: page.locator(`a[href="${href}"]`) });
  await link.getByRole("button", { name: "Resolve" }).click();
  await expect(link.getByRole("button", { name: "Reopen" })).toBeVisible();
  await link.getByRole("button", { name: "Turn off" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Turn off" }).click();
  await expect(page.getByText("Link turned off.")).toBeVisible();

  await guest.goto(href);
  await expect(guest.getByText("This link isn't active").last()).toBeVisible();
  await guest.goto("/r/not-a-token");
  await expect(guest.getByText("This link isn't active").last()).toBeVisible();
  await guest.close();
});

test("seeker completes a learning hub lesson", async ({ page }) => {
  await signInAs(page, "seeker");
  await visit(page, "/app/learning", "Learning hub");
  await visit(page, "/app/learning/demo-resume-basics", "Resume basics");
  const undo = page.getByRole("button", { name: "Mark not done" });
  if (await undo.count()) {
    await undo.click();
    await expect(page.getByText("Marked not done.")).toBeVisible();
  }
  await page.getByRole("button", { name: "Mark complete" }).click();
  await expect(page.getByText("Marked complete.")).toBeVisible();
  await visit(page, "/app/learning/demo-cover-letter-template", "Cover letter template");
  await expect(page.getByText("Premium content")).toBeVisible();
  await expect(page.getByText("Dear [name]")).toHaveCount(0);
});
