import { expect, test, type Page } from "@playwright/test";
import { signInAs, visit } from "./helpers";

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
