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
