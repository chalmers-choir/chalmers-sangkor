import { expect, test } from "@playwright/test";
import { signIn } from "./sign-in";
test("owner composes the fixed-hero homepage, previews, publishes", async ({
  page,
}, info) => {
  await page.goto("/admin/login/");
  await signIn(page);
  await expect(page).toHaveURL(/\/admin\/$/);
  await page.goto("/admin/front-page/");
  await expect(page).toHaveURL(/\/admin\/front-page\/$/);
  const before = await (
    await page.request.get("/api/admin/front-page/")
  ).json();
  // Start each project with the published composition, then exercise actual UI movement.
  expect(
    (
      await page.request.post("/api/admin/front-page/", {
        headers: { Origin: new URL(page.url()).origin },
        data: {
          operation: "save",
          expected: before.version,
          content: before.current,
        },
      })
    ).ok(),
  ).toBe(true);
  await page.reload();
  const initial = await (
    await page.request.get("/api/admin/front-page/")
  ).json();
  const title = `Röster ${info.project.name}\nför oss\nsamman.`;
  await page.getByRole("button", { name: "Redigera rubrik" }).click();
  await page
    .getByRole("dialog", { name: "Rubrik" })
    .getByLabel("Rubrik")
    .fill(title);
  await page.getByRole("dialog").getByRole("button", { name: "Klart" }).click();
  await page.getByRole("button", { name: "Redigera inledningstext" }).click();
  await page
    .getByRole("dialog")
    .getByLabel("Inledningstext")
    .fill("Vår nya gemenskap i musiken.");
  await page.getByRole("dialog").getByRole("button", { name: "Klart" }).click();
  await page.getByRole("button", { name: "Redigera första knappen" }).click();
  await page
    .getByRole("dialog")
    .getByLabel("Knapptext")
    .fill("Våra livekonserter");
  await page.getByRole("dialog").getByRole("button", { name: "Klart" }).click();
  await page.getByRole("button", { name: "Redigera huvudbild" }).click();
  const hero = page.getByRole("dialog", { name: "Huvudbild" });
  const photo = hero.getByLabel("Bild i biblioteket");
  const options = await photo.locator("option").evaluateAll((options) =>
    options.map((option) => ({
      value: (option as HTMLOptionElement).value,
      label: option.textContent,
    })),
  );
  const alternative = options.find(
    (option) => option.value !== initial.working.image,
  )!;
  expect(alternative.label).toContain("filversion");
  await photo.selectOption(alternative.value);
  await hero.getByRole("button", { name: "Klart", exact: true }).click();
  await page
    .getByRole("button", { name: "Dölj rekrytering", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Visa rekrytering", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  const bookingUp = page.getByRole("button", {
    name: "Flytta bokning uppåt",
    exact: true,
  });
  while (!(await bookingUp.isDisabled())) {
    await bookingUp.focus();
    await page.keyboard.press("Enter");
  }
  await page.getByRole("button", { name: "Spara utkast" }).click();
  await expect(page.getByRole("status")).toHaveText("Utkast sparat.");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `.local/screenshots/${info.project.name}-front-page-editor-afterScrollTop.png`,
    fullPage: true,
  });
  const preview = await page.context().newPage();
  await preview.goto("/admin/front-page/preview/");
  await expect(preview.getByRole("heading", { level: 1 })).toHaveAccessibleName(
    title.replaceAll("\n", " "),
  );
  await expect(preview.locator(".hero img")).toHaveAttribute(
    "src",
    alternative.value.replace("/media/", "/api/admin/media/"),
  );
  await expect(preview.locator(".join-banner")).toHaveCount(0);
  expect(
    await preview
      .locator("[data-home-section]")
      .evaluateAll((nodes) =>
        nodes.map((n) => n.getAttribute("data-home-section")),
      ),
  ).toEqual([
    "booking",
    ...initial.working.sections
      .filter(
        (s: { id: string }) => s.id !== "booking" && s.id !== "recruitment",
      )
      .map((s: { id: string }) => s.id),
  ]);
  await expect(preview.locator("header.site-header")).toBeVisible();
  await expect(preview.locator(".site-footer")).toBeVisible();
  await preview.emulateMedia({ reducedMotion: "reduce" });
  await expect(preview.getByRole("heading", { level: 1 })).toHaveAccessibleName(
    title.replaceAll("\n", " "),
  );
  await preview.evaluate(() => window.scrollTo(0, 0));
  await preview.screenshot({
    path: `.local/screenshots/${info.project.name}-front-page-preview-afterScrollTop.png`,
    fullPage: true,
  });
  await preview.close();
  const publicPage = await page.context().newPage();
  await publicPage.goto("/");
  await expect(
    publicPage.getByRole("heading", { level: 1 }),
  ).not.toHaveAccessibleName(title.replaceAll("\n", " "));
  await page.getByRole("button", { name: "Publicera", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "Publiceringen är sparad",
  );
  await publicPage.reload();
  await expect(
    publicPage.getByRole("heading", { level: 1 }),
  ).toHaveAccessibleName(title.replaceAll("\n", " "));
  await expect(
    publicPage.getByRole("link", { name: "Våra livekonserter" }),
  ).toBeVisible();
  await expect
    .poll(async () => {
      const src = await publicPage.locator(".hero img").getAttribute("src");
      return src
        ? new URL(src, publicPage.url()).searchParams.get("url")
        : null;
    })
    .toBe(alternative.value);
  await expect(publicPage.locator(".join-banner")).toHaveCount(0);
  await publicPage.evaluate(() => window.scrollTo(0, 0));
  await publicPage.screenshot({
    path: `.local/screenshots/${info.project.name}-front-page-public-afterScrollTop.png`,
    fullPage: true,
  });
  await expect(
    page.getByRole("button", { name: "Återställ föregående publicering" }),
  ).toHaveCount(0);
  await publicPage.close();
  const current = await (
    await page.request.get("/api/admin/front-page/")
  ).json();
  const headers = { Origin: new URL(page.url()).origin };
  expect(
    (
      await page.request.post("/api/admin/front-page/", {
        headers,
        data: {
          operation: "save",
          expected: current.version,
          content: initial.current,
        },
      })
    ).ok(),
  ).toBe(true);
  const saved = await (await page.request.get("/api/admin/front-page/")).json();
  expect(
    (
      await page.request.post("/api/admin/front-page/", {
        headers,
        data: { operation: "publish", expected: saved.version },
      })
    ).ok(),
  ).toBe(true);
});
