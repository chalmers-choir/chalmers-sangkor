import { expect, test } from "@playwright/test";
test("owner edits, previews, publishes and restores one choir", async ({
  page,
}, info) => {
  await page.goto("/admin/login/");
  await page.getByLabel("E-postadress").fill("owner@example.test");
  await page
    .getByLabel("Lösenord", { exact: true })
    .fill("Disposable owner password 42!");
  await page.getByRole("button", { name: "Logga in", exact: true }).click();
  await page.getByRole("link", { name: "Redigera körer →" }).click();
  await page.getByRole("link", { name: "Redigera →" }).first().click();
  const before = await (await page.request.get("/api/admin/choirs/kk/")).json();
  const description = `Kammarkör ${info.project.name} ny beskrivning`;
  await page.getByLabel("Beskrivning").fill(description);
  await page
    .getByLabel("Repetition: dag och eventuell tid")
    .fill("Måndagar 19.00");
  await page.getByRole("button", { name: "Spara utkast" }).click();
  await expect(page.getByRole("status")).toHaveText("Utkast sparat.");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `.local/screenshots/${info.project.name}-choir-editor-afterScrollTop.png`,
    fullPage: true,
  });
  const popup = page.waitForEvent("popup");
  await page.getByRole("link", { name: "Förhandsvisa sparat utkast" }).click();
  const preview = await popup;
  await expect(preview.getByText(description)).toBeVisible();
  await preview.evaluate(() => window.scrollTo(0, 0));
  await preview.screenshot({
    path: `.local/screenshots/${info.project.name}-choir-preview-afterScrollTop.png`,
    fullPage: true,
  });
  await preview.close();
  await page.getByRole("button", { name: "Publicera", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "Publiceringen är sparad",
  );
  await page.goto("/sok-till-koren/");
  await expect(page.getByText("Måndagar 19.00").first()).toBeVisible();
  await page.goto("/admin/choirs/kk/");
  await page
    .getByRole("button", { name: "Återställ föregående publicering" })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "Publiceringen är sparad",
  );
  const restored = await (
    await page.request.get("/api/admin/choirs/kk/")
  ).json();
  expect(restored.current).toEqual(before.current);
  expect(restored.working.description).toBe(description);
});
