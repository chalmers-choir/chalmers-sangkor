import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createDatabase } from "../../src/db/client";
import { mediaVersions } from "../../src/db/schema";
import { eq } from "drizzle-orm";
import { execFileSync } from "node:child_process";
function libraryImage(alt: string, credit: string) {
  return execFileSync(
    "bun",
    ["tests/support/seed-library-image.ts", alt, credit],
    { encoding: "utf8" },
  ).trim();
}
import { adminNavigationLink } from "./admin-navigation";
import { ownerContent, signIn } from "./sign-in";

test("owner edits library metadata and selects an image for a contact", async ({
  page,
  browser,
}, info) => {
  const imageId = libraryImage("Privat uppladdningsprov", "");
  await page.goto("/admin/login/");
  await signIn(page);
  await (await adminNavigationLink(page, "Bilder")).click();
  const description = `Privat körbild ${info.project.name}`;
  const row = page.locator(`[data-image-id="${imageId}"]`);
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
    baseURL: process.env.APP_ORIGIN,
  });
  try {
    expect((await anonymous.request.get(`/media/${imageId}/`)).status()).toBe(
      404,
    );
    await page.goto("/admin/contacts/");
    await page.getByRole("button", { name: "Redigera Bokning" }).click();
    const dialog = page.getByRole("dialog");
    const select = dialog.getByLabel("Bild ur bildbanken (valfritt)");
    await expect(select).toBeVisible();
    await select.selectOption(`/media/${imageId}/`);
    await expect(dialog.locator(".image-select-preview")).toHaveJSProperty(
      "naturalWidth",
      1024,
    );
    await dialog.getByRole("button", { name: "Avbryt", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
  } finally {
    await anonymous.close();
  }
});

test("owner chooses replacement deliberately, sees usage protection and deletes the unused version", async ({
  page,
}, info) => {
  await page.goto("/admin/login/");
  await signIn(page);
  await (await adminNavigationLink(page, "Bilder")).click();
  const owner = await ownerContent(page);
  const before = await (await owner.read("choirs/kk")).json();
  const originalId = before.current.image.split("/")[2];
  const protectedRow = page.locator(`[data-image-id="${originalId}"]`);
  await protectedRow.getByRole("button", { name: /Redigera/ }).click();
  const protectedCard = page.getByRole("dialog", { name: "Redigera bild" });
  await expect(
    protectedCard.getByText(
      "Bilden kan inte tas bort, eftersom den används i:",
    ),
  ).toBeVisible();
  await expect(
    protectedCard.getByRole("button", { name: "Ta bort bilden" }),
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
      headers: { Origin: process.env.APP_ORIGIN! },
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
  expect(
    (
      await page.request.put("/api/admin/media/upload/" + prepared.id + "/", {
        headers: {
          "Content-Type": "image/webp",
          Origin: process.env.APP_ORIGIN!,
        },
        data: bytes,
      })
    ).status(),
  ).toBe(200);
  expect(
    (
      await page.request.post("/api/admin/media/", {
        headers: { Origin: process.env.APP_ORIGIN! },
        data: { operation: "recover", id: prepared.id },
      })
    ).status(),
  ).toBe(200);
  await page.goto("/admin/pages/choirs/kk/");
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
  expect((await (await owner.read("choirs/kk")).json()).current.image).toBe(
    `/media/${prepared.id}/`,
  );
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
  const row = page.locator(`[data-image-id="${prepared.id}"]`);
  await row.getByRole("button", { name: /Redigera/ }).click();
  const card = page.getByRole("dialog", { name: "Redigera bild" });
  await expect(
    card.getByText("Bilden används inte någonstans.", { exact: false }),
  ).toBeVisible();
  await card.getByRole("button", { name: "Ta bort bilden" }).click();
  await expect(
    card.getByText("Ta bort bilden permanent?", {
      exact: false,
    }),
  ).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `.local/screenshots/${info.project.name}-image-retention.png`,
    fullPage: true,
  });
  await card.getByRole("button", { name: "Ja, ta bort bilden" }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("Bilden är borttagen.");
  expect(
    (await page.request.get(`/api/admin/media/${prepared.id}/`)).status(),
  ).toBe(404);
  await expect(page.locator(`[data-image-id="${originalId}"]`)).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});

test("a deletion that storage could not finish can be tried again", async ({
  page,
}, info) => {
  const id = libraryImage(`Misslyckad borttagning ${info.project.name}`, "");
  const database = createDatabase(process.env.DATABASE_URL!);
  try {
    await database.db
      .update(mediaVersions)
      .set({ ready: false, deletionPending: true, expiresAt: new Date(0) })
      .where(eq(mediaVersions.id, id));
  } finally {
    await database.close();
  }

  await page.goto("/admin/login/");
  await signIn(page);
  await (await adminNavigationLink(page, "Bilder")).click();
  const image = page.locator(`[data-image-id="${id}"]`);
  await expect(image).toContainText("Borttagningen misslyckades");
  await image.getByRole("button", { name: /Redigera/ }).click();
  await page.getByRole("button", { name: "Försök ta bort igen" }).click();
  await expect(page.getByRole("status")).toContainText("Bilden är borttagen.");
  await expect(image).toHaveCount(0);
});

test("owner uploads a file from the library through the same-origin API", async ({
  page,
}, info) => {
  await page.goto("/admin/login/");
  await signIn(page);
  await (await adminNavigationLink(page, "Bilder")).click();
  await page
    .getByRole("button", { name: "Ladda upp en bild", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Ladda upp en bild" });
  await dialog
    .getByLabel(/Bildfil/)
    .setInputFiles("scripts/media-import/christmas-concert.webp");
  await dialog
    .getByLabel("Bildbeskrivning")
    .fill("API-uppladdning " + info.project.name);
  const sent = page.waitForResponse(
    (response) =>
      response.request().method() === "PUT" &&
      response.url().includes("/api/admin/media/upload/"),
  );
  await dialog
    .getByRole("button", { name: "Ladda upp och kontrollera" })
    .click();
  const result = await sent;
  expect(new URL(result.url()).origin).toBe(new URL(page.url()).origin);
  expect(result.status()).toBe(200);
  await expect(page.getByRole("status")).toContainText(
    "Bilden är kontrollerad och sparad i biblioteket.",
  );
});
