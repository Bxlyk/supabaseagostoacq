import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { signInAs } from "./helpers";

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
