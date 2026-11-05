import { expect, test } from "@playwright/test";
test("owner edits, orders, previews, publishes and restores FAQs", async ({
  page,
}, info) => {
  await page.goto("/admin/login/");
  await page.getByLabel("E-postadress").fill("owner@example.test");
  await page
    .getByLabel("Lösenord", { exact: true })
    .fill("Disposable owner password 42!");
  await page.getByRole("button", { name: "Logga in", exact: true }).click();
  await page.getByRole("link", { name: "Redigera vanliga frågor →" }).click();
  const baseline = await (await page.request.get("/api/admin/faqs/")).json();
  await page.getByRole("button", { name: "Lägg till fråga" }).click();
  const added = page.locator("fieldset").last();
  await added
    .getByLabel("Fråga", { exact: true })
    .fill(`Fråga ${info.project.name}?`);
  await added.getByLabel("Svar", { exact: true }).fill("Ett redigerat svar.");
  const up = added.getByRole("button", { name: /Flytta fråga .* uppåt/ });
  await up.focus();
  await page.keyboard.press("Enter");
  await expect(
    page
      .locator("fieldset")
      .nth(baseline.working.length - 1)
      .getByLabel("Fråga", { exact: true }),
  ).toHaveValue(`Fråga ${info.project.name}?`);
  await page.getByRole("button", { name: "Spara utkast" }).click();
  await expect(page.getByRole("status")).toHaveText("Utkast sparat.");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `.local/screenshots/${info.project.name}-faqs-editor-afterScrollTop.png`,
    fullPage: true,
  });
  const popup = page.waitForEvent("popup");
  await page.getByRole("link", { name: "Förhandsvisa sparat utkast" }).click();
  const preview = await popup;
  await expect(
    preview.getByRole("button", { name: `Fråga ${info.project.name}?` }),
  ).toBeVisible();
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
  await expect(
    page.getByRole("button", { name: `Fråga ${info.project.name}?` }),
  ).toBeVisible();
  await page.goto("/admin/faqs/");
  await page
    .getByRole("button", { name: "Återställ föregående publicering" })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "Publiceringen är sparad",
  );
  const restored = await (await page.request.get("/api/admin/faqs/")).json();
  expect(restored.current).toEqual(baseline.current);
  expect(
    restored.working.some(
      (f: { question: string }) => f.question === `Fråga ${info.project.name}?`,
    ),
  ).toBe(true);
});
