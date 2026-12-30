import { expect, test, type Page } from "@playwright/test";

type Role = "admin" | "staff" | "client" | "seeker";

async function signInAs(page: Page, role: Role) {
  await page.goto("/sign-in");
  await page.getByTestId(`dev-sign-in-${role}`).click();
  await expect(page).not.toHaveURL(/\/sign-in/);
}

test.describe("signed out", () => {
  test("protected areas send visitors to sign in", async ({ page }) => {
    for (const path of ["/admin", "/staff", "/employer", "/app"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/sign-in$/);
    }
  });

  test("sign in links to password reset", async ({ page }) => {
    await page.goto("/sign-in");
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);
    await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  });

  test("reset page without a session asks for a new link", async ({ page }) => {
    await page.goto("/reset-password");
    await expect(page).toHaveURL(/\/forgot-password\?expired=1$/);
    await expect(page.getByText("That reset link has expired.")).toBeVisible();
  });
});

test.describe("admin", () => {
  test("lands on the back office and can open every admin screen", async ({ page }) => {
    await signInAs(page, "admin");
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { level: 2, name: /^Good (Morning|Afternoon|Evening), / })).toBeVisible();

    await page.goto("/admin/hires");
    await expect(page.getByRole("heading", { name: "Mark as hired" }).first()).toBeVisible();

    await page.goto("/staff/settings");
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
    await expect(page.getByText("Signed in as Admin.")).toBeVisible();
  });
});

test.describe("staff", () => {
  test("lands on the staff overview and is kept out of admin", async ({ page }) => {
    await signInAs(page, "staff");
    await expect(page).toHaveURL(/\/staff$/);
    await expect(page.getByRole("heading", { level: 2, name: /^Good (Morning|Afternoon|Evening), / })).toBeVisible();

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/staff$/);
  });
});

test.describe("employer", () => {
  test("sees anonymous candidates only and is kept out of other areas", async ({ page }) => {
    await signInAs(page, "client");
    await expect(page).toHaveURL(/\/employer$/);
    await expect(page.getByRole("heading", { level: 1, name: "Hiring overview" })).toBeVisible();
    await page.goto("/employer/candidates");
    await expect(page.getByRole("heading", { name: "Candidates to review" })).toBeVisible();
    // Needs `pnpm seed:demo`: the Acme demo employer has candidates in its queue.
    await expect(page.getByText(/^C-\d+$/).first()).toBeVisible();

    const body = await page.locator("body").innerText();
    expect(body).not.toMatch(/@demo\.agostoacq\.test/);
    for (const name of ["Daniel Kim", "Priya Shah", "Aisha Bello", "Grace Oduya"]) {
      expect(body).not.toContain(name);
    }

    for (const path of ["/admin", "/staff", "/app"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/employer$/);
    }
  });
});

test.describe("seeker", () => {
  test("lands on the seeker home and can open settings", async ({ page }) => {
    await signInAs(page, "seeker");
    await expect(page).toHaveURL(/\/app$/);

    await expect(page.getByRole("heading", { name: "Your search plan" })).toBeVisible();
    await expect(page.getByText("Next steps", { exact: true })).toBeVisible();
    await expect(page.getByText(/not available yet/)).toHaveCount(0);

    await page.goto("/app/settings");
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();

    await page.goto("/app/chat");
    await expect(page.getByRole("heading", { name: "Chat with Bria" })).toBeVisible();

    await page.goto("/employer");
    await expect(page).toHaveURL(/\/app$/);
  });

  test("shell: seeker nav routes open with the chat button", async ({ page }) => {
    await signInAs(page, "seeker");
    for (const [path, heading] of [
      ["/app/jobs", "Jobs for you"],
      ["/app/resumes", "Resume"],
      ["/app/applications", "Applications"],
      ["/app/practice", "Practice"],
      ["/app/plans", /You've used \d+ of \d+ free AI rewrites this month|Plans & coaching/],
    ] as const) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expect(page.getByRole("link", { name: /^Chat with Bria/ })).toBeVisible();
    }
    await page.getByRole("button", { name: /^Notifications/ }).click();
    await expect(page.getByRole("dialog").getByText("Notifications", { exact: true })).toBeVisible();
  });
});
