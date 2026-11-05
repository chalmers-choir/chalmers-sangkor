import { expect, test } from "@playwright/test";

test("published photos show a placeholder while responsive images load", async ({
  page,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/\/_next\/image\/?\?/, async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const photo = page.locator(".hero img");
    await expect(photo).toHaveAttribute("srcset", /_next\/image/);
    await expect(photo).toHaveAttribute("style", /data:image/);
    await expect(photo).toHaveAttribute("data-image-loaded", "false");
    release();
    await expect
      .poll(() =>
        photo.evaluate(
          (element: HTMLImageElement) =>
            element.complete && element.naturalWidth > 0,
        ),
      )
      .toBe(true);
    await expect(photo).toHaveAttribute("data-image-loaded", "true");
  } finally {
    release();
  }
});
