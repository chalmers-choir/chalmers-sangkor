import { expect, test } from "@playwright/test";
import { adminNavigationLink } from "./admin-navigation";
import { ownerContent, signIn } from "./sign-in";
test("owner edits, orders, previews, publishes FAQs", async ({
  page,
}, info) => {
  await page.goto("/admin/login/");
  await signIn(page);
  await (await adminNavigationLink(page, "Vanliga frågor")).click();
  const owner = await ownerContent(page);
  const baseline = await (await owner.read("faqs")).json();
  const question = `Fråga ${info.project.name} ${Date.now()}?`;
  await page.getByRole("button", { name: "Lägg till fråga" }).click();
  const added = page.locator(".faq-editor-card").last();
  await added.getByLabel("Fråga", { exact: true }).fill(question);
  await added.getByLabel("Svar", { exact: true }).fill("Ett redigerat svar.");
  const up = added.getByRole("button", { name: /Flytta fråga .* uppåt/ });
  await up.focus();
  await page.keyboard.press("Enter");
  await expect(
    page
      .locator(".faq-editor-card")
      .nth(baseline.working.length - 1)
      .getByLabel("Fråga", { exact: true }),
  ).toHaveValue(question);
  await page.getByRole("button", { name: "Spara utkast" }).click();
  await expect(
    page.getByRole("button", { name: "Spara utkast" }),
  ).toBeDisabled();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `.local/screenshots/${info.project.name}-faqs-editor-afterScrollTop.png`,
    fullPage: true,
  });
  const popup = page.waitForEvent("popup");
  await page.getByRole("link", { name: "Förhandsvisa sparat utkast" }).click();
  const preview = await popup;
  await expect(preview.getByRole("button", { name: question })).toBeVisible();
  await preview.evaluate(() => window.scrollTo(0, 0));
  await preview.screenshot({
    path: `.local/screenshots/${info.project.name}-faqs-preview-afterScrollTop.png`,
    fullPage: true,
  });
  await preview.close();
  await page.getByRole("button", { name: "Publicera", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "Publiceringen är sparad",
  );
  await page.goto("/sok-till-koren/");
  await expect(page.getByRole("button", { name: question })).toBeVisible();
  await page.goto("/admin/faqs/");
  await expect(
    page.getByRole("button", { name: "Återställ föregående publicering" }),
  ).toHaveCount(0);
});
