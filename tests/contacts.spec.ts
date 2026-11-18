import { expect, test } from "@playwright/test";
test("owner edits, previews, publishes contacts", async ({ page }, info) => {
  await page.goto("/admin/login/");
  await page.getByLabel("E-postadress").fill("owner@example.test");
  await page
    .getByLabel("Lösenord", { exact: true })
    .fill("Disposable owner password 42!");
  await page.getByRole("button", { name: "Logga in", exact: true }).click();
  await page.getByRole("link", { name: "Kontakter", exact: true }).click();

  await page.getByRole("button", { name: "Redigera Bokning" }).click();
  await page.locator("#name-booking").fill(`Bokning ${info.project.name}`);
  await page.locator("#email-booking").fill("booking@example.com");
  await page.locator("#phone-booking").fill("");
  await expect(page.locator("#name-booking")).toBeVisible();
  const imageOption = await page
    .getByLabel("Bild ur bildbanken (valfritt)")
    .locator("option")
    .nth(1)
    .getAttribute("value");
  await page
    .getByLabel("Bild ur bildbanken (valfritt)")
    .selectOption(imageOption!);
  await page.getByRole("button", { name: "Klar", exact: true }).click();
  await expect(
    page.getByText(`Bokning ${info.project.name}`, { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Spara utkast" }),
  ).toBeEnabled();
  await expect(page.getByLabel("Visad rubrik")).toHaveCount(0);
  await page.getByRole("button", { name: "Spara utkast" }).click();
  await expect(page.getByRole("status")).toHaveText("Utkast sparat.");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `.local/screenshots/${info.project.name}-contacts-editor.png`,
    fullPage: true,
  });
  const popup = page.waitForEvent("popup");
  await page.getByRole("link", { name: "Förhandsvisa sparat utkast" }).click();
  const preview = await popup;
  await expect(preview.getByText(`Bokning ${info.project.name}`)).toBeVisible();
  await expect(preview.locator(".contact-photo img")).toHaveCount(1);
  await expect(
    preview.getByRole("link", { name: "Skicka en bokningsförfrågan" }),
  ).toHaveAttribute(
    "href",
    "mailto:booking%40example.com?subject=Bokningsf%C3%B6rfr%C3%A5gan",
  );
  await preview.evaluate(() => window.scrollTo(0, 0));
  await preview.screenshot({
    path: `.local/screenshots/${info.project.name}-contacts-preview.png`,
    fullPage: true,
  });
  await preview.close();
  await page.getByRole("button", { name: "Publicera", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "uppdatering har begärts",
  );
  await page.goto("/kontakta-oss/");
  await expect(
    page.getByRole("link", { name: "Skicka en bokningsförfrågan" }),
  ).toHaveAttribute(
    "href",
    "mailto:booking%40example.com?subject=Bokningsf%C3%B6rfr%C3%A5gan",
  );
  await expect(page.locator('a[href^="tel:"]')).toHaveCount(1);
  await expect(page.locator(".contact-photo img")).toHaveCount(1);
  await page.goto("/admin/contacts/");
  await expect(
    page.getByRole("button", { name: "Återställ föregående publicering" }),
  ).toHaveCount(0);
});
