import { execFileSync } from "node:child_process";
import type { Page } from "@playwright/test";

/** Issues a fresh code through the owner CLI, exactly as an operator would. */
export function ownerSignInCode() {
  const output = execFileSync(
    "bun",
    ["scripts/owner.ts", "sign-in-code", "owner@example.test"],
    { encoding: "utf8" },
  );
  return /Sign-in code: (\S+)/.exec(output)![1];
}

/** Completes the login form already open on the page. */
export async function signIn(page: Page) {
  await page.getByLabel("Inloggningskod").fill(ownerSignInCode());
  await page.getByRole("button", { name: "Logga in", exact: true }).click();
}
