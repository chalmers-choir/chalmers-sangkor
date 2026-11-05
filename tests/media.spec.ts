import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { createDatabase } from "../src/db/client";
import { mediaVersions } from "../src/db/schema";
import { eq } from "drizzle-orm";
const { put } = createRequire(resolve(process.cwd(), "package.json"))(
  "@vercel/blob",
) as typeof import("@vercel/blob");
test("owner edits library metadata and selects an image for a concert", async ({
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
  const row = page.locator(`tr[data-image-id="${selected.id}"]`);
  await row.getByRole("button", { name: /Redigera/ }).click();
  const card = page.getByRole("dialog", { name: "Redigera bild" });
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
    await page
      .getByRole("button", { name: "Redigera Konsert", exact: true })
      .click();
    await expect(page.getByLabel("Bild ur bildbanken")).toBeVisible();
    await page
      .getByLabel("Bild ur bildbanken")
      .selectOption(`/media/${selected.id}/`);
    await expect(page.locator(".concert-image-preview")).toHaveJSProperty(
      "naturalWidth",
      1024,
    );
    await page.getByRole("button", { name: "Avbryt", exact: true }).click();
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

test("owner chooses replacement deliberately, sees usage protection and confirms cleanup", async ({
  page,
}, info) => {
  await page.goto("/admin/login/");
  await page.getByLabel("E-postadress").fill("owner@example.test");
  await page
    .getByLabel("Lösenord", { exact: true })
    .fill("Disposable owner password 42!");
  await page.getByRole("button", { name: "Logga in", exact: true }).click();
  await page.getByRole("link", { name: "Öppna bildbiblioteket →" }).click();
  const before = await (await page.request.get("/api/admin/choirs/kk/")).json();
  const originalId = before.current.image.split("/")[2];
  const protectedRow = page.locator(`tr[data-image-id="${originalId}"]`);
  await protectedRow.getByRole("button", { name: /Redigera/ }).click();
  const protectedCard = page.getByRole("dialog", { name: "Redigera bild" });
  await expect(
    protectedCard.getByText("Kan inte tas bort. Används i:"),
  ).toBeVisible();
  await expect(
    protectedCard.getByRole("button", { name: "Ta bort oanvänd version" }),
  ).toHaveCount(0);
  await protectedCard
    .getByRole("button", { name: "Ladda upp ny version" })
    .click();
  await expect(page.getByLabel("Spara som", { exact: true })).not.toHaveValue(
    "",
  );
  await expect(
    page.getByText("En ny version ändrar inga placeringar.", { exact: false }),
  ).toBeVisible();
  const replaces = await page
    .getByLabel("Spara som", { exact: true })
    .inputValue();
  const bytes = await readFile("scripts/media-import/christmas-concert.webp");
  const prepared = await (
    await page.request.post("/api/admin/media/", {
      headers: { Origin: process.env.BETTER_AUTH_URL! },
      data: {
        operation: "prepare",
        replaces,
        alt: before.current.alt,
        credit: "",
        contentType: "image/webp",
        size: bytes.length,
      },
    })
  ).json();
  await put(prepared.pathname, bytes, {
    access: "private",
    contentType: "image/webp",
    addRandomSuffix: false,
  });
  expect(
    (
      await page.request.post("/api/admin/media/", {
        headers: { Origin: process.env.BETTER_AUTH_URL! },
        data: { operation: "recover", id: prepared.id },
      })
    ).status(),
  ).toBe(200);
  // Setup an elapsed reservation to exercise immediate permanent cleanup in a real browser.
  const database = createDatabase(process.env.DATABASE_URL!);
  try {
    await database.db
      .update(mediaVersions)
      .set({ expiresAt: new Date("2000-01-01") })
      .where(eq(mediaVersions.id, prepared.id));
  } finally {
    await database.close();
  }
  await page.goto("/admin/choirs/kk/");
  const originalLabel = await page
    .getByLabel("Bild", { exact: true })
    .locator(`option[value="/media/${originalId}/"]`)
    .textContent();
  const replacementLabel = await page
    .getByLabel("Bild", { exact: true })
    .locator(`option[value="/media/${prepared.id}/"]`)
    .textContent();
  expect(originalLabel).toContain("filversion 1");
  expect(replacementLabel).toMatch(/filversion [2-9]/);
  await page
    .getByLabel("Bild", { exact: true })
    .selectOption(`/media/${prepared.id}/`);
  await page.getByRole("button", { name: "Spara utkast" }).click();
  await expect(page.getByRole("status")).toHaveText("Utkast sparat.");
  await page.getByRole("button", { name: "Publicera", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "Publiceringen är sparad",
  );
  expect(
    (await (await page.request.get("/api/admin/choirs/kk/")).json()).current
      .image,
  ).toBe(`/media/${prepared.id}/`);
  // Publish the original image again to release the replacement.
  await page
    .getByLabel("Bild", { exact: true })
    .selectOption(before.current.image);
  await page.getByRole("button", { name: "Spara utkast" }).click();
  await expect(page.getByRole("status")).toHaveText("Utkast sparat.");
  await page.getByRole("button", { name: "Publicera", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "Publiceringen är sparad",
  );
  await page.goto("/admin/images/");
  const row = page.locator(`tr[data-image-id="${prepared.id}"]`);
  await row.getByRole("button", { name: /Redigera/ }).click();
  const card = page.getByRole("dialog", { name: "Redigera bild" });
  await expect(
    card.getByText("Oanvänd version.", { exact: false }),
  ).toBeVisible();
  await card.getByRole("button", { name: "Ta bort oanvänd version" }).click();
  await expect(
    card.getByText("Ta bort just denna version och dess original permanent?", {
      exact: false,
    }),
  ).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `.local/screenshots/${info.project.name}-image-retention.png`,
    fullPage: true,
  });
  await card
    .getByRole("button", { name: "Ja, ta bort versionen permanent" })
    .click();
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText(
    "Bildversionen och dess lagrade original är borttagna",
  );
  expect(
    (await page.request.get(`/api/admin/media/${prepared.id}/`)).status(),
  ).toBe(404);
  await expect(page.locator(`tr[data-image-id="${originalId}"]`)).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});
