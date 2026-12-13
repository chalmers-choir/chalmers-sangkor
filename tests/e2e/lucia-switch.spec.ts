import { expect, test } from "@playwright/test";

import { signIn } from "./sign-in";

test("Lucia variant is edited on the overview", async ({ page }) => {
  await page.goto("/admin/login/");
  await signIn(page);
  await expect(page).toHaveURL(/\/admin\/$/);

  const lucia = page.getByRole("switch", { name: "Visa Lucia-varianten" });
  await expect(lucia).toBeVisible();
  const initial = await lucia.isChecked();
  await lucia.click();
  await expect(lucia).toHaveAttribute("aria-checked", String(!initial));
  await expect(
    page.getByRole("button", { name: "Spara utkast" }),
  ).toBeEnabled();

  await page.goto("/admin/contacts/");
  await expect(
    page.getByRole("switch", { name: "Visa Lucia-varianten" }),
  ).toHaveCount(0);
});
