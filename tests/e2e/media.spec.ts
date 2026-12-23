import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createDatabase } from "../../src/db/client";
import { mediaVersions } from "../../src/db/schema";
import { eq } from "drizzle-orm";
import { libraryImage } from "../support/library-image";
import { adminNavigationLink } from "./admin-navigation";
import { ownerContent, signIn } from "./sign-in";

test("owner edits library metadata and selects an image for a contact", async ({
  page,
  browser,
}, info) => {
  const imageId = await libraryImage("Privat uppladdningsprov", "");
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

test("owner chooses replacement deliberately, sees usage protection and confirms cleanup", async ({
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
      await page.request.put(prepared.uploadUrl, {
        headers: { "Content-Type": "image/webp" },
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
  await expect(page.locator(`[data-image-id="${originalId}"]`)).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});

test("a newly uploaded image explains why its deletion must wait", async ({
  page,
}, info) => {
  await page.clock.install();
  await page.goto("/admin/login/");
  await signIn(page);
  await expect(await adminNavigationLink(page, "Bilder")).toBeVisible();
  const bytes = await readFile("scripts/media-import/christmas-concert.webp");
  const write = async (data: object) => {
    const response = await page.request.post("/api/admin/media/", {
      headers: { Origin: process.env.APP_ORIGIN! },
      data,
    });
    expect(response.status()).toBe(200);
    return response.json();
  };
  const prepared = await write({
    operation: "prepare",
    alt: `Nyss uppladdad ${info.project.name}`,
    credit: "",
    contentType: "image/webp",
    size: bytes.length,
  });
  await page.request.put(prepared.uploadUrl, {
    headers: { "Content-Type": "image/webp" },
    data: bytes,
  });
  await write({ operation: "recover", id: prepared.id });

  await page.goto("/admin/images/");
  const edit = page
    .locator(`[data-image-id="${prepared.id}"]`)
    .getByRole("button", { name: /Redigera/ });
  const card = page.getByRole("dialog", { name: "Redigera bild" });
  const reason = card.getByText("Bilden laddades upp nyligen", {
    exact: false,
  });
  const finish = card.getByRole("button", { name: "Slutför borttagningen" });
  await edit.click();
  await card.getByRole("button", { name: "Ta bort oanvänd version" }).click();
  await card
    .getByRole("button", { name: "Ja, ta bort versionen permanent" })
    .click();
  await expect(reason).toContainText(/Slutför borttagningen kl\. \d\d:\d\d\./);
  await expect(finish).toBeDisabled();
  await page.screenshot({
    path: `.local/screenshots/${info.project.name}-image-removal-wait.png`,
  });

  // The reason is still there when the owner comes back.
  await page.reload();
  await edit.click();
  await expect(reason).toBeVisible();
  await expect(finish).toBeDisabled();

  // The upload link expires while the dialog is open.
  const database = createDatabase(process.env.DATABASE_URL!);
  try {
    await database.db
      .update(mediaVersions)
      .set({ expiresAt: new Date("2000-01-01") })
      .where(eq(mediaVersions.id, prepared.id));
  } finally {
    await database.close();
  }
  await page.clock.fastForward("11:00");
  await expect(reason).toHaveCount(0);
  await finish.click();
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText(
    "Bildversionen och dess lagrade original är borttagna",
  );
});
