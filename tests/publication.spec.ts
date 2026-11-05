import { expect, test } from "@playwright/test";
test("owner creates independent concert drafts, previews, publishes and hides/shows without publishing a working draft", async ({
  page,
  browser,
}, info) => {
  await page.goto("/admin/login/");
  await page.getByLabel("E-postadress").fill("owner@example.test");
  await page
    .getByLabel("Lösenord", { exact: true })
    .fill("Disposable owner password 42!");
  await page.getByRole("button", { name: "Logga in", exact: true }).click();
  await page.getByRole("link", { name: "Redigera konsert →" }).click();
  await expect(
    page.getByRole("heading", { name: "Konserter", exact: true }),
  ).toBeVisible();
  const name = `Vårkonsert ${info.project.name} ${Date.now()}`;
  await page
    .getByRole("button", { name: "Skapa konsert", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Skapa konsert" }),
  ).toBeVisible();
  await page.getByLabel("Konsertens namn").fill(name);
  await page
    .getByRole("button", { name: "Skapa konsert", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Redigera konsert", exact: true }),
  ).toBeVisible();
  const id = new URL(page.url()).searchParams.get("id")!;
  const endpoint = `/api/admin/concert/?id=${encodeURIComponent(id)}`;
  const initial = await (await page.request.get(endpoint)).json();
  const path = `/konserter/${initial.working.slug}/`;
  expect(initial.working.longDescription).toBe("");
  expect(initial.working.image).toBe("");
  expect(initial.working.ticketUrl).toBe("");
  for (const label of [
    "Sidans huvudrubrik",
    "Rubrik i konsertkortet",
    "Bild ur biblioteket",
    "Text på biljettknappen",
    "Etikett",
    "Konserttext, stycke 1",
  ])
    await expect(page.getByLabel(label, { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Återställ/ })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Spara utkast", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Publicera", exact: true }).click();
  await expect(page.locator("p[role=alert]")).toContainText("före publicering");
  const visitor = await browser.newContext({
    baseURL: process.env.BETTER_AUTH_URL,
  });
  try {
    expect((await visitor.request.get(path)).status()).toBe(404);
    await page.getByRole("button", { name: "Redigera Konsert" }).click();
    await page.getByLabel("Kammarkören (KK)").check();
    await page.getByLabel("Damkören (DK)").check();
    await page
      .getByLabel("Kort beskrivning", { exact: true })
      .fill("En ny vårkväll med körsång.");
    await page
      .getByLabel("Lång beskrivning", { exact: true })
      .fill("Ett helt nytt konsertprogram.\n\nMusik för alla.");
    await page.getByRole("button", { name: "Klar", exact: true }).click();
    await page
      .getByRole("button", { name: "Redigera Föreställningar" })
      .click();
    await page.getByLabel("Lokal", { exact: true }).fill("Aulan");
    await page.getByLabel("Adress", { exact: true }).fill("Gatan 1, Göteborg");

    await page
      .getByRole("button", { name: "Lägg till föreställning", exact: true })
      .click();
    await page
      .getByLabel("Föreställning 1", { exact: true })
      .fill("2027-04-01T19:00");
    await page
      .getByRole("button", { name: "Lägg till föreställning", exact: true })
      .click();
    await page
      .getByLabel("Föreställning 2", { exact: true })
      .fill("2027-04-02T19:00");
    await page.getByRole("button", { name: "Klar", exact: true }).click();
    await page
      .getByRole("button", { name: "Redigera Biljetter och priser" })
      .click();
    await page
      .getByLabel("Betalningsinformation (valfri)", { exact: true })
      .fill("Betala vid entrén.");
    await page
      .getByLabel("Biljettlänk (https, valfri)", { exact: true })
      .fill("https://example.test/tickets");
    await page
      .getByRole("button", { name: "Lägg till pris", exact: true })
      .click();
    await page.getByLabel("Priskategori 1", { exact: true }).fill("Alla");
    await page.getByLabel("Pris 1", { exact: true }).fill("Gratis");
    await page.getByRole("button", { name: "Klar", exact: true }).click();
    await page
      .getByRole("button", { name: "Spara utkast", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Spara utkast", exact: true }),
    ).toBeDisabled();
    const popup = page.waitForEvent("popup");
    await page
      .getByRole("link", { name: "Förhandsvisa sparat utkast" })
      .click();
    const preview = await popup;
    await expect(
      preview.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    await expect(
      preview.getByText("Musik för alla.", { exact: true }),
    ).toBeVisible();
    expect(
      await preview.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
    await preview.evaluate(() => window.scrollTo(0, 0));
    await preview.screenshot({
      path: `.local/screenshots/${info.project.name}-concert-preview.png`,
      fullPage: true,
    });
    await preview.close();
    expect((await visitor.request.get(path)).status()).toBe(404);
    await page
      .getByRole("button", { name: "Visa på webbplatsen", exact: true })
      .click();
    await expect(page.getByRole("status")).toContainText("Ändringen är sparad");
    const publicPage = await visitor.newPage();
    await publicPage.goto(path);
    await expect(
      publicPage.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    await expect(publicPage.getByText("Gratis", { exact: true })).toBeVisible();
    await expect(publicPage.locator(".event-photo")).toHaveCount(0);
    expect(
      await publicPage.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
    await publicPage.evaluate(() => window.scrollTo(0, 0));
    await publicPage.screenshot({
      path: `.local/screenshots/${info.project.name}-concert-published.png`,
      fullPage: true,
    });
    await page.getByRole("button", { name: "Redigera Konsert" }).click();
    await page
      .getByLabel("Konsertens namn")
      .fill(`${name} hemligt arbetsutkast`);
    await page.getByRole("button", { name: "Klar", exact: true }).click();
    await page
      .getByRole("button", { name: "Spara utkast", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Spara utkast", exact: true }),
    ).toBeDisabled();
    await page
      .getByRole("button", { name: "Dölj från webbplatsen", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Visa på webbplatsen", exact: true }),
    ).toBeVisible();
    expect((await visitor.request.get(path)).status()).toBe(404);
    for (const publicPath of ["/", "/konserter/", "/sitemap.xml"])
      expect(
        await (await visitor.request.get(publicPath)).text(),
      ).not.toContain(initial.working.slug);
    await page
      .getByRole("button", { name: "Visa på webbplatsen", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Dölj från webbplatsen", exact: true }),
    ).toBeVisible();
    await publicPage.reload();
    await expect(
      publicPage.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    await expect(
      publicPage.getByText(`${name} hemligt arbetsutkast`, { exact: true }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Publicera", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Publicera", exact: true }),
    ).toBeDisabled();
    await expect(page.getByRole("status")).toHaveCount(0);
    const current = await (await page.request.get(endpoint)).json();
    expect(
      (
        await page.request.post("/api/admin/concert/", {
          headers: { Origin: process.env.BETTER_AUTH_URL! },
          data: { operation: "restore", id, expected: current.version },
        })
      ).status(),
    ).toBe(422);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: `.local/screenshots/${info.project.name}-concert-editor.png`,
      fullPage: true,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
    await page
      .getByRole("link", { name: "← Alla konserter", exact: true })
      .click();
    await expect(
      page.getByRole("heading", {
        name: `${name} hemligt arbetsutkast`,
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("listitem")
        .filter({ hasText: `${name} hemligt arbetsutkast` })
        .getByLabel("Medverkande körer: DK, KK"),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "2027", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Skapa konsert", exact: true })
      .click();
    await page
      .getByLabel("Konsertens namn")
      .fill(`Fristående utkast ${info.project.name}`);
    await page
      .getByRole("button", { name: "Skapa konsert", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Redigera konsert", exact: true }),
    ).toBeVisible();
    expect(await (await visitor.request.get(path)).text()).toContain(name);
  } finally {
    const state = await (await page.request.get(endpoint)).json();
    if (!state.hidden && state.current)
      await page.request.post("/api/admin/concert/", {
        headers: { Origin: process.env.BETTER_AUTH_URL! },
        data: { operation: "hide", id, expected: state.version },
      });
    await visitor.close();
  }
});
