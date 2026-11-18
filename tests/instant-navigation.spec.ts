import { expect, test } from "@playwright/test";
import { instant } from "@next/playwright";

test.skip(
  process.env.EXPOSE_TESTING_API !== "1",
  "Requires a testing-enabled production build",
);

test("concert listing is present on initial load", async ({
  page,
  baseURL,
}) => {
  await instant(
    page,
    async () => {
      await page.goto("/konserter/");
      await expect(
        page.getByRole("heading", { name: "Vi ses framför scenen." }),
      ).toBeVisible();
    },
    { baseURL },
  );
});

test("concert listing is present during client navigation", async ({
  page,
}) => {
  await page.goto("/");
  const link = page.getByRole("link", { name: "Upplev oss live" });
  await expect(link).toBeVisible();
  await instant(page, async () => {
    await link.click();
    await expect(
      page.getByRole("heading", { name: "Vi ses framför scenen." }),
    ).toBeVisible();
  });
});

test("admin navigation shows a loading state while the editor loads", async ({
  page,
}) => {
  await page.goto("/admin/login/");
  await page.getByLabel("E-postadress").fill("owner@example.test");
  await page
    .getByLabel("Lösenord", { exact: true })
    .fill("Disposable owner password 42!");
  await page.getByRole("button", { name: "Logga in", exact: true }).click();
  const link = page.getByRole("link", { name: "Startsida", exact: true });
  await expect(link).toBeVisible();
  await instant(page, async () => {
    await link.click();
    await expect(page.getByRole("status")).toHaveText("Laddar sidan…");
  });
  await expect(
    page.getByRole("heading", { name: "Redigera startsidan" }),
  ).toBeVisible();
});
