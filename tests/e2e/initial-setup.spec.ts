import { expect, test } from "@playwright/test";

import { requireDisposableDatabase } from "../integration/disposable";
import { signIn } from "./sign-in";

test("an owner can publish initial content on a migrated database", async ({
  page,
}) => {
  test.skip(
    process.env.TEST_FRESH_SETUP !== "1",
    "Requires an unseeded database with a test owner",
  );
  requireDisposableDatabase();
  await page.goto("/admin/login/");
  await signIn(page);
  const setup = page.getByRole("button", { name: "Importera och publicera" });
  await expect(setup).toBeVisible();
  await page.reload();
  await setup.click();
  await expect(
    page.getByRole("switch", { name: "Visa Lucia-varianten" }),
  ).toBeVisible({ timeout: 15000 });
  await page.reload();
  await expect(setup).toHaveCount(0);
  await expect(
    page.getByRole("switch", { name: "Visa Lucia-varianten" }),
  ).toBeVisible();
});
