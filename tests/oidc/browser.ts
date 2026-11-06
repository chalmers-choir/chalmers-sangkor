import { expect, type Page } from "@playwright/test";

export async function signInWithHub(
  page: Page,
  principal: "admin" | "limited" | "user" = "admin",
) {
  await page.getByRole("button", { name: "Logga in med CSK Hub" }).click();
  await expect(
    page.getByRole("heading", { name: "Local CSK Hub test issuer" }),
  ).toBeVisible();
  const label =
    principal === "admin"
      ? "Continue as test Admin"
      : principal === "limited"
        ? "Continue as limited editor"
        : "Continue as ordinary User";
  await page.getByRole("button", { name: label }).click();
}
