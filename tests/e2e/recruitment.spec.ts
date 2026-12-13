import { expect, test } from "@playwright/test";
import { signIn } from "./sign-in";
test("owner edits, previews, publishes the joint recruitment round", async ({
  page,
}, info) => {
  await page.goto("/admin/login/");
  await signIn(page);
  await expect(page).toHaveURL(/\/admin\/$/);
  await page.goto("/admin/recruitment/");
  await page
    .getByLabel("Period eller termin")
    .fill(`Våren ${info.project.name}`);
  const applicationStatus = page.getByRole("switch", {
    name: "Ansökan är öppen",
  });
  await applicationStatus.uncheck();
  await page
    .getByLabel("Information när ansökan är stängd")
    .fill("Anmäl ditt intresse.");
  await page
    .getByLabel("Länk till intresseformulär (https)")
    .fill("https://example.com/interest");
  await applicationStatus.check();
  await page
    .getByLabel("Information när ansökan är öppen")
    .fill("Ansök till vår gemensamma kör.");
  await page
    .getByLabel("Ansökningslänk (https)")
    .fill("https://example.com/apply");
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
    "Publiceringen är sparad",
  );
  await page.goto("/sok-till-koren/");
  await expect(page.getByText(`Våren ${info.project.name}`)).toBeVisible();
  await page.goto("/admin/recruitment/");
  await applicationStatus.uncheck();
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
    "Publiceringen är sparad",
  );
  await page.goto("/");
  await expect(page.getByText("Anmäl ditt intresse.")).toBeVisible();
  await page.goto("/om-oss/");
  await expect(page.getByText("Anmäl ditt intresse.")).toBeVisible();
  await page.goto("/admin/recruitment/");
  await expect(
    page.getByRole("button", { name: "Återställ föregående publicering" }),
  ).toHaveCount(0);
});
