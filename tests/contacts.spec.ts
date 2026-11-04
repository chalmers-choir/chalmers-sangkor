import { expect, test } from "@playwright/test";
test("owner reorders, previews, publishes and restores contacts", async ({
  page,
}, info) => {
  await page.goto("/admin/login/");
  await page.getByLabel("E-postadress").fill("owner@example.test");
  await page
    .getByLabel("Lösenord", { exact: true })
    .fill("Disposable owner password 42!");
  await page.getByRole("button", { name: "Logga in", exact: true }).click();
  await page.getByRole("link", { name: "Redigera kontakter →" }).click();
  const baseline = await (
    await page.request.get("/api/admin/contacts/")
  ).json();
  await page.locator("#name-booking").fill(`Bokning ${info.project.name}`);
  await page.locator("#email-booking").fill("booking@example.com");
  await page.locator("#phone-booking").fill("+46 70-123 45 67");
  await page.getByRole("button", { name: "Flytta ned" }).first().click();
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
  await expect(
    page.getByRole("link", { name: "+46 70-123 45 67" }),
  ).toHaveAttribute("href", "tel:+46701234567");
  await page.goto("/admin/contacts/");
  await page
    .getByRole("button", { name: "Återställ föregående publicering" })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "uppdatering har begärts",
  );
  const restored = await (
    await page.request.get("/api/admin/contacts/")
  ).json();
  expect(restored.current).toEqual(baseline.current);
  expect(
    restored.working.find(
      (contact: { purpose: string }) => contact.purpose === "booking",
    ).name,
  ).toBe(`Bokning ${info.project.name}`);
});
