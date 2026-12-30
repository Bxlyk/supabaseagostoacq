import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { expect, type Page } from "@playwright/test";

export type Role = "admin" | "staff" | "client" | "seeker";

const E2E_CHAT_BODY = /^(Following up|Checking in) \d+$/;

function envLocal(name: string) {
  const fromProcess = process.env[name];
  if (fromProcess) return fromProcess;
  try {
    const text = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");
    const line = text.split("\n").find((row) => row.startsWith(`${name}=`));
    return line ? line.slice(name.length + 1).trim() : "";
  } catch {
    return "";
  }
}

/** Tests cannot delete chat rows as the signed-in user. Remove only the e2e line they just sent. */
export async function deleteE2eChatMessage(body: string) {
  if (!E2E_CHAT_BODY.test(body)) throw new Error("Refusing to delete a chat message that is not an e2e leftover.");
  const url = envLocal("NEXT_PUBLIC_SUPABASE_URL");
  const secret = envLocal("SUPABASE_SECRET_KEY");
  if (!url || !secret) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are required to clean up e2e chat messages.");
  const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await db.from("messages").delete().eq("body", body);
  if (error) throw new Error("Could not clean up the e2e chat message.");
}

export async function signInAs(page: Page, role: Role) {
  await page.goto("/sign-in");
  await page.getByTestId(`dev-sign-in-${role}`).click();
  await expect(page).not.toHaveURL(/\/sign-in/);
}

/** Opens a route and checks it rendered without an error or horizontal overflow on a phone. */
export async function visit(page: Page, path: string, heading: string | RegExp) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  await expect(page.getByText(/Something went wrong|not available yet|Could not load/)).toHaveCount(0);
  const desktop = page.viewportSize();
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, `${path} overflows on a phone`).toBeLessThanOrEqual(1);
  if (desktop) await page.setViewportSize(desktop);
}
