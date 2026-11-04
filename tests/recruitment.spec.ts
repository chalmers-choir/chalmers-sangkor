import { expect, test } from "@playwright/test";
test("owner edits, previews, publishes and restores the joint recruitment round", async ({
  page,
}, info) => {
  await page.goto("/admin/login/");
  await page.getByLabel("E-postadress").fill("owner@example.test");
  await page
    .getByLabel("Lösenord", { exact: true })
    .fill("Disposable owner password 42!");
  await page.getByRole("button", { name: "Logga in", exact: true }).click();
  await page.getByRole("link", { name: "Redigera rekrytering →" }).click();
  await page
    .getByLabel("Period eller termin")
    .fill(`Våren ${info.project.name}`);
  await page.getByLabel("Ansökningens status").selectOption("open");
  await page
    .getByLabel("Information när ansökan är öppen")
    .fill("Ansök till vår gemensamma kör.");
  await page
    .getByLabel("Ansökningslänk (https)")
    .fill("https://example.com/apply");
  await page
    .getByLabel("Information när ansökan är stängd")
    .fill("Anmäl ditt intresse.");
  await page
    .getByLabel("Länk till intresseformulär (https)")
    .fill("https://example.com/interest");
  await expect(page.getByLabel("Rubrik", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Spara utkast" }).click();
  await expect(page.getByRole("status")).toHaveText("Utkast sparat.");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `.local/screenshots/${info.project.name}-recruitment-editor.png`,
    fullPage: true,
  });
  const popup = page.waitForEvent("popup");
  await page.getByRole("link", { name: "Förhandsvisa sparat utkast" }).click();
  const preview = await popup;
  await expect(
    preview.getByText(`Våren ${info.project.name}`).first(),
  ).toBeVisible();
  await expect(
    preview.getByRole("link", { name: "Ansök till kören" }),
  ).toHaveAttribute("href", "https://example.com/apply");
  await preview.evaluate(() => window.scrollTo(0, 0));
  await preview.screenshot({
    path: `.local/screenshots/${info.project.name}-recruitment-preview.png`,
    fullPage: true,
  });
  await preview.close();
  await page.getByRole("button", { name: "Publicera", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "uppdatering har begärts",
  );
  await page.goto("/sok-till-koren/");
  await expect(page.getByText(`Våren ${info.project.name}`)).toBeVisible();
  await page.goto("/admin/recruitment/");
  await page.getByLabel("Ansökningens status").selectOption("closed");
  await page.getByRole("button", { name: "Spara utkast" }).click();
  await expect(page.getByRole("status")).toHaveText("Utkast sparat.");
  const closedPopup = page.waitForEvent("popup");
  await page.getByRole("link", { name: "Förhandsvisa sparat utkast" }).click();
  const closedPreview = await closedPopup;
  await expect(
    closedPreview.getByText("Anmäl ditt intresse.", { exact: true }),
  ).toBeVisible();
  await expect(
    closedPreview.getByRole("link", { name: "Anmäl intresse" }),
  ).toHaveAttribute("href", "https://example.com/interest");
  await closedPreview.close();
  await page.getByRole("button", { name: "Publicera", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "uppdatering har begärts",
  );
  await page.goto("/");
  await expect(page.getByText("Anmäl ditt intresse.")).toBeVisible();
  await page.goto("/om-oss/");
  await expect(page.getByText("Anmäl ditt intresse.")).toBeVisible();
  await page.goto("/admin/recruitment/");
  await page
    .getByRole("button", { name: "Återställ föregående publicering" })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "uppdatering har begärts",
  );
  const restored = await (
    await page.request.get("/api/admin/recruitment/")
  ).json();
  expect(restored.current.status).toBe("open");
  expect(restored.working.semester).toBe(`Våren ${info.project.name}`);
});
