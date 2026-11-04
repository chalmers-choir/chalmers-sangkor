import { expect, test } from "@playwright/test";
test("owner edits library metadata while concert controls stay deferred and existing image survives", async ({
  page,
  browser,
}, info) => {
  await page.goto("/admin/login/");
  await page.getByLabel("E-postadress").fill("owner@example.test");
  await page
    .getByLabel("Lösenord", { exact: true })
    .fill("Disposable owner password 42!");
  await page.getByRole("button", { name: "Logga in", exact: true }).click();
  await page.getByRole("link", { name: "Öppna bildbiblioteket →" }).click();
  const library = await (await page.request.get("/api/admin/media/")).json();
  const selected = library.find(
    (image: { id: string; alt: string }) =>
      image.alt === "Privat uppladdningsprov" ||
      image.alt.startsWith("Privat körbild"),
  );
  expect(
    selected,
    "signed callback fixture is imported before browser tests",
  ).toBeTruthy();
  const description = `Privat körbild ${info.project.name}`;
  const card = page
    .locator("form.media-card")
    .filter({ has: page.locator(`#alt-${selected.id}`) });
  await card.getByLabel("Bildbeskrivning", { exact: true }).fill(description);
  await card
    .getByLabel("Fotograf / bildkälla (om känt)", { exact: true })
    .fill("Browserfotograf");
  await card.getByRole("button", { name: "Spara bilduppgifter" }).click();
  await expect(card.getByRole("status")).toContainText(
    "Bilduppgifterna är sparade",
  );
  await expect(card.locator("img")).toHaveJSProperty("naturalWidth", 1024);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `.local/screenshots/${info.project.name}-image-library.png`,
    fullPage: true,
  });
  const anonymous = await browser.newContext({
    baseURL: process.env.BETTER_AUTH_URL,
  });
  try {
    expect(
      (await anonymous.request.get(`/media/${selected.id}/`)).status(),
    ).toBe(404);
    await page.goto("/admin/concert/?id=concert%3Ajulkonsert-2026");
    await expect(page.getByLabel("Bild ur biblioteket")).toHaveCount(0);
    await expect(
      page.getByLabel("Bildbeskrivning på konsertsidan"),
    ).toHaveCount(0);
    const popup = page.waitForEvent("popup");
    await page
      .getByRole("link", { name: "Förhandsvisa sparat utkast" })
      .click();
    const preview = await popup;
    await expect(preview.locator(".event-photo img")).toHaveJSProperty(
      "naturalWidth",
      1024,
    );
    await expect(
      preview.getByText("Foto: CFFC, Hannah Oliv", { exact: true }),
    ).toBeVisible();
    await preview.evaluate(() => window.scrollTo(0, 0));
    await preview.screenshot({
      path: `.local/screenshots/${info.project.name}-media-preview.png`,
      fullPage: true,
    });
    await preview.close();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
  } finally {
    await anonymous.close();
  }
});
