import { execFileSync } from "node:child_process";
import type { Page } from "@playwright/test";

import { contentActions } from "../support/content-actions";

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

/** The editors' Server Actions with the page's session, for setup and checks. */
export async function ownerContent(page: Page) {
  const base = process.env.APP_ORIGIN!;
  const cookies = await page.context().cookies(base);

  return contentActions({
    base,
    cookie: cookies.map(({ name, value }) => `${name}=${value}`).join("; "),
  });
}
