import { expect, test, type Page } from "@playwright/test";
import { deleteE2eChatMessage, signInAs, visit } from "./helpers";

const DEMO_SEEKERS = [
  ["daniel-kim", "Daniel Kim"],
  ["priya-shah", "Priya Shah"],
  ["marco-rossi", "Marco Rossi"],
  ["aisha-bello", "Aisha Bello"],
  ["lucas-moreau", "Lucas Moreau"],
  ["hana-sato", "Hana Sato"],
  ["tyrese-jackson", "Tyrese Jackson"],
  ["maria-lopez", "Maria Lopez"],
  ["ethan-brooks", "Ethan Brooks"],
  ["nora-khalil", "Nora Khalil"],
  ["sam-whitaker", "Sam Whitaker"],
  ["grace-oduya", "Grace Oduya"],
];

/** Checks the rendered HTML (including the RSC payload) for candidate identity. */
async function expectAnonymous(page: Page) {
  const html = await page.content();
  for (const [slug, name] of DEMO_SEEKERS) {
    expect(html).not.toContain(name);
    expect(html).not.toContain(`${slug}@`);
  }
}

test("employer dashboard shows live hiring numbers", async ({ page }) => {
  await signInAs(page, "client");
  await visit(page, "/employer", "Hiring overview");
  await expect(page.getByText("Open roles", { exact: true })).toBeVisible();
  await expect(page.getByText("Next invoice due")).toBeVisible();
  await expect(page.getByText("Job order status")).toBeVisible();
  await expectAnonymous(page);
});

test("employer creates, edits and cancels a job order", async ({ page }) => {
  await signInAs(page, "client");
  await visit(page, "/employer/jobs", "Job orders");
  await expectAnonymous(page);
  await visit(page, "/employer/jobs/new", "New job order");
  const title = `E2E Picker ${Date.now()}`;
  await page.getByLabel("Job title").fill(title);
  await page.getByText("Temp", { exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Openings").fill("2");
  await page.getByLabel("Minimum pay ($)").fill("18");
  await page.getByLabel("Maximum pay ($)").fill("22");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Location").fill("Chicago, IL");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Required skills").fill("Picking, Safety");
  await page.getByRole("button", { name: "Submit job order" }).click();
  await page.getByRole("link", { name: "View job order" }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(page.getByText("$18–$22 / hour")).toBeVisible();
  await expectAnonymous(page);

  await page.getByRole("link", { name: "Edit" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Edit job order" })).toBeVisible();
  await page.getByLabel("Job title").fill(`${title} II`);
  for (const next of ["How many, and at what pay?", "When and where?", "What does the role need?"]) {
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("heading", { name: next })).toBeVisible();
  }
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("link", { name: "View job order" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `${title} II` })).toBeVisible();

  await page.getByRole("button", { name: "Cancel order" }).click();
  await page.getByLabel("Reason (optional)").fill("Test cleanup");
  await page.getByRole("button", { name: "Cancel job order" }).click();
  await expect(page.getByText("Reason: Test cleanup")).toBeVisible();
});

test("employer reviews one anonymous candidate at a time", async ({ page }) => {
  await signInAs(page, "client");
  await visit(page, "/employer/candidates", "Candidates to review");
  await expectAnonymous(page);
  const yes = page.getByRole("button", { name: "Yes", exact: true });
  if (await yes.count()) {
    await expect(yes).toHaveCount(1);
    await expect(page.getByRole("button", { name: "No", exact: true })).toBeVisible();
    await expect(page.getByLabel("Note to Bria (optional)")).toBeVisible();
    await expect(page.getByText("Bria's note")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: /^C-\d+$/ })).toHaveCount(1);
  } else {
    await expect(page.getByText("You're all caught up")).toBeVisible();
  }
});

test("employer opens invoices and timesheets", async ({ page }) => {
  await signInAs(page, "client");
  await visit(page, "/employer/invoices", "Invoices");
  await expectAnonymous(page);
  await expect(page.getByText("Draft", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Pay now/i })).toHaveCount(0);
  await page.getByRole("button", { name: /^View INV/ }).first().click();
  await expect(page.getByRole("dialog").getByText("Total")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Timesheets" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Timesheets" })).toBeVisible();
  await visit(page, "/employer/timesheets", "Timesheets");
  await expectAnonymous(page);
  const reject = page.getByRole("button", { name: "Reject" }).first();
  if (await reject.count()) {
    await reject.click();
    await expect(page.getByRole("dialog").getByRole("button", { name: "Reject" })).toBeDisabled();
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  }
});

test("employer messages Bria and views interviews", async ({ page }) => {
  await signInAs(page, "client");
  await visit(page, "/employer/messages", "Messages");
  await expectAnonymous(page);
  const text = `Checking in ${Date.now()}`;
  try {
    await page.getByRole("textbox", { name: "Message" }).fill(text);
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText(text)).toBeVisible();
    await page.reload();
    await expect(page.getByText(text)).toBeVisible();
  } finally {
    await deleteE2eChatMessage(text);
  }
  await visit(page, "/employer/interviews", "Interviews");
  await expectAnonymous(page);
});
