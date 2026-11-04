import { expect, test } from "@playwright/test";
test("owner previews, publishes and restores a concert without discarding the next draft", async ({
  page,
  browser,
}, info) => {
  const prefetched = new Set<string>();
  page.on("requestfinished", (request) => {
    if (request.headers()["rsc"] === "1")
      prefetched.add(new URL(request.url()).pathname);
  });
  await page.goto("/");
  // Full prefetch on the visible public concert link warms the detail route.
  await expect(
    page.getByRole("link", { name: "Om konserten", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Om konserten", exact: true })
    .scrollIntoViewIfNeeded();
  await page.waitForLoadState("networkidle");
  if (process.env.NODE_ENV !== "development") {
    await expect
      .poll(() => prefetched.has("/konserter/julkonsert-2026/"))
      .toBe(true);
  }
  await page.goto("/admin/login/");
  await page.getByLabel("E-postadress").fill("owner@example.test");
  await page
    .getByLabel("Lösenord", { exact: true })
    .fill("Disposable owner password 42!");
  await page.getByRole("button", { name: "Logga in", exact: true }).click();
  await page.getByRole("link", { name: "Redigera konsert →" }).click();
  // Warm public content in this same client router immediately before editing.
  await page.getByRole("link", { name: "Visa publicerad konsert →" }).click();
  await expect(page).toHaveURL(/\/konserter\/julkonsert-2026\//);
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Redigera konsert" }),
  ).toBeVisible();
  const baseline = await (await page.request.get("/api/admin/concert/")).json();
  const original = baseline.current ?? baseline.working;
  const suffix = ` ${info.project.name} publicering`;
  const visitor = await browser.newContext({
    baseURL: process.env.BETTER_AUTH_URL,
  });
  const publicPage = await visitor.newPage();
  await publicPage.goto("/");
  await publicPage.waitForLoadState("networkidle");
  try {
    await page
      .getByLabel("Sidans huvudrubrik", { exact: true })
      .fill(original.headline + suffix);
    await page
      .getByLabel("Rubrik i konsertkortet")
      .fill("  " + original.shortTitle + suffix + "  ");
    await page
      .getByLabel("Konserttext, stycke 2")
      .fill(original.paragraphs[1] + suffix);
    await page
      .getByLabel("Lokal", { exact: true })
      .fill("Vasaaulan, redigerad");
    await page.getByLabel("Pris 1", { exact: true }).fill("210 kr");
    await page
      .getByLabel("Föreställning 1", { exact: true })
      .fill("2026-11-27T21:30");
    await page
      .getByRole("button", { name: "Spara utkast", exact: true })
      .click();
    await expect(page.getByRole("status")).toHaveText("Utkast sparat.");
    await expect(page.getByLabel("Rubrik i konsertkortet")).toHaveValue(
      original.shortTitle + suffix,
    );
    await expect(
      page.getByText("Opublicerade ändringar", { exact: false }),
    ).toBeVisible();
    const popup = page.waitForEvent("popup");
    await page
      .getByRole("link", { name: "Förhandsvisa sparat utkast" })
      .click();
    const preview = await popup;
    await expect(
      preview.getByRole("heading", {
        name: original.headline + suffix,
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      preview.getByText(original.paragraphs[1] + suffix),
    ).toBeVisible();
    await expect(preview.getByText("21.30", { exact: true })).toBeVisible();
    const response = await preview.request.get("/admin/concert/preview/");
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(response.headers()["x-robots-tag"]).toContain("noindex");
    await preview.screenshot({
      path: `.local/screenshots/${info.project.name}-concert-preview.png`,
      fullPage: true,
    });
    await preview.close();
    await publicPage
      .getByRole("link", { name: "Om konserten", exact: true })
      .click();
    await expect(
      publicPage.getByRole("heading", { name: original.headline, exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Publicera", exact: true }).click();
    await expect(page.getByRole("status")).toContainText(
      "uppdatering har begärts",
    );
    await page.screenshot({
      path: `.local/screenshots/${info.project.name}-concert-editor.png`,
      fullPage: true,
    });
    await page.getByRole("link", { name: "Visa publicerad konsert →" }).click();
    await expect(
      page.getByRole("heading", {
        name: original.headline + suffix,
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByText("210 kr", { exact: true })).toBeVisible();
    await page.screenshot({
      path: `.local/screenshots/${info.project.name}-concert-published.png`,
      fullPage: true,
    });
    // An already-open anonymous page receives no cross-browser invalidation push.
    await expect(
      publicPage.getByRole("heading", { name: original.headline, exact: true }),
    ).toBeVisible();
    await publicPage.reload();
    await expect(
      publicPage.getByRole("heading", {
        name: original.headline + suffix,
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("link", { name: "Chalmers Sångkör, startsida", exact: true })
      .click();
    await expect(
      page.getByRole("heading", {
        name: original.shortTitle + suffix,
        exact: true,
      }),
    ).toBeVisible();
    await page.locator('main a[href="/konserter/"]').first().click();
    await expect(
      page.getByRole("heading", {
        name: original.shortTitle + suffix,
        exact: true,
      }),
    ).toBeVisible();
    await page.goto("/admin/concert/");
    await page
      .getByLabel("Sidans huvudrubrik", { exact: true })
      .fill("Nästa arbetsutkast");
    await page
      .getByRole("button", { name: "Spara utkast", exact: true })
      .click();
    await expect(page.getByRole("status")).toHaveText("Utkast sparat.");
    await page
      .getByRole("button", {
        name: "Återställ föregående publicering",
        exact: true,
      })
      .click();
    await expect(page.getByRole("status")).toContainText(
      "uppdatering har begärts",
    );
    await expect(
      page.getByLabel("Sidans huvudrubrik", { exact: true }),
    ).toHaveValue("Nästa arbetsutkast");
    await publicPage.reload();
    await expect(
      publicPage.getByRole("heading", { name: original.headline, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Publicera", exact: true }),
    ).toBeEnabled();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
  } finally {
    const state = await (await page.request.get("/api/admin/concert/")).json();
    const saved = await (
      await page.request.post("/api/admin/concert/", {
        headers: { Origin: process.env.BETTER_AUTH_URL! },
        data: { operation: "save", expected: state.version, content: original },
      })
    ).json();
    await page.request.post("/api/admin/concert/", {
      headers: { Origin: process.env.BETTER_AUTH_URL! },
      data: { operation: "publish", expected: saved.state.version },
    });
    await visitor.close();
  }
});
