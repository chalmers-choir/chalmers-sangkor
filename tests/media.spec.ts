import { expect, test } from "@playwright/test";
test("owner selects a private library photo, previews focal placement and publishes/restores its image and credit", async ({
  page,
  browser,
}, info) => {
  const prefetched = new Set<string>();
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
  await page.screenshot({
    path: `.local/screenshots/${info.project.name}-image-library.png`,
    fullPage: true,
  });
  const anonymous = await browser.newContext({
    baseURL: process.env.BETTER_AUTH_URL,
  });
  const visitor = await anonymous.newPage();
  visitor.on("requestfinished", (request) => {
    if (request.headers()["rsc"] === "1")
      prefetched.add(new URL(request.url()).pathname);
  });
  const imageAddress = `/media/${selected.id}/`;
  expect((await anonymous.request.get(imageAddress)).status()).toBe(404);
  await visitor.goto("/");
  await visitor
    .getByRole("link", { name: "Om konserten", exact: true })
    .scrollIntoViewIfNeeded();
  await visitor.waitForLoadState("networkidle");
  if (process.env.NODE_ENV !== "development")
    await expect
      .poll(() => prefetched.has("/konserter/julkonsert-2026/"))
      .toBe(true);
  await page.getByRole("link", { name: "Välj bild på konserten →" }).click();
  const before = await (await page.request.get("/api/admin/concert/")).json();
  try {
    await page.getByLabel("Bild ur biblioteket").selectOption(selected.id);
    await page.locator("#detailFocal-x").fill("23");
    await page.locator("#detailFocal-y").fill("68");
    await page.locator("#featureFocal-x").fill("71");
    await expect(
      page.getByLabel("Bildbeskrivning på konsertsidan"),
    ).toHaveValue(description);
    await page
      .getByRole("button", { name: "Spara utkast", exact: true })
      .click();
    await expect(page.getByRole("status")).toHaveText("Utkast sparat.");
    expect((await anonymous.request.get(imageAddress)).status()).toBe(404);
    const popup = page.waitForEvent("popup");
    await page
      .getByRole("link", { name: "Förhandsvisa sparat utkast" })
      .click();
    const preview = await popup;
    const photo = preview.getByRole("img", { name: description, exact: true });
    await expect(photo).toHaveJSProperty("naturalWidth", 1024);
    await expect(photo).toHaveCSS("object-position", "23% 68%");
    await expect(
      preview.getByText("Foto: Browserfotograf", { exact: true }),
    ).toBeVisible();
    await preview.screenshot({
      path: `.local/screenshots/${info.project.name}-media-preview.png`,
      fullPage: true,
    });
    await preview.close();
    await page.getByRole("button", { name: "Publicera", exact: true }).click();
    await expect(page.getByRole("status")).toContainText(
      "uppdatering har begärts",
    );
    await visitor
      .getByRole("link", { name: "Om konserten", exact: true })
      .click();
    // An already-prefetched anonymous router has no cross-browser invalidation push.
    if (process.env.NODE_ENV !== "development")
      await expect(
        visitor.getByRole("img", {
          name: before.current.detailAlt,
          exact: true,
        }),
      ).toBeVisible();
    await visitor.reload();
    await expect(
      visitor.getByRole("img", { name: description, exact: true }),
    ).toHaveJSProperty("naturalWidth", 1024);
    await expect(
      visitor.getByText("Foto: Browserfotograf", { exact: true }),
    ).toBeVisible();
    expect((await anonymous.request.get(imageAddress)).status()).toBe(200);
    await page.screenshot({
      path: `.local/screenshots/${info.project.name}-media-editor.png`,
      fullPage: true,
    });
    await page
      .getByRole("button", {
        name: "Återställ föregående publicering",
        exact: true,
      })
      .click();
    await expect(page.getByRole("status")).toContainText(
      "uppdatering har begärts",
    );
    await expect(page.getByLabel("Bild ur biblioteket")).toHaveValue(
      selected.id,
    );
    await visitor.reload();
    await expect(
      visitor.getByText(`Foto: ${before.current.imageCredit}`, { exact: true }),
    ).toBeVisible();
    expect((await anonymous.request.get(imageAddress)).status()).toBe(404);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
  } finally {
    const state = await (await page.request.get("/api/admin/concert/")).json();
    await page.request.post("/api/admin/concert/", {
      data: {
        operation: "save",
        expected: state.version,
        content: before.working,
      },
    });
    await anonymous.close();
  }
});
