import { expect, test } from "@playwright/test";
import { ownerSignInCode, signIn } from "./sign-in";

test("owner signs in, opens private administration and signs out", async ({
  page,
}, testInfo) => {
  await page.goto("/admin/");
  await expect(page).toHaveURL(/\/admin\/login\//);
  await page.screenshot({
    path: `.local/screenshots/${testInfo.project.name}-login.png`,
    fullPage: true,
  });
  await expect(
    page.getByRole("button", { name: "Logga in som ägare" }),
  ).toHaveCount(0);
  await signIn(page);
  await expect(
    page.getByRole("heading", { name: "Översikt", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByText("owner@example.test", { exact: true }),
  ).toHaveCount(0);
  // On narrow screens the navigation, with its sign-out button, sits behind the menu.
  const menu = page.getByRole("button", { name: "Öppna menyn" });
  if (await menu.isVisible()) await menu.click();
  await expect(
    page.getByRole("complementary").getByRole("button", { name: "Logga ut" }),
  ).toBeVisible();
  await page.screenshot({
    path: `.local/screenshots/${testInfo.project.name}-shell.png`,
    fullPage: true,
  });
  const boundary = await page.request.get("/api/admin/session/");
  expect(boundary.status()).toBe(200);
  expect(boundary.headers()["cache-control"]).toContain("private");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
  await page.getByRole("button", { name: "Logga ut", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/login\//);
  await expect(page.getByRole("button", { name: "Logga ut" })).toHaveCount(0);
  expect((await page.request.get("/api/admin/session/")).status()).toBe(401);
});

test("the admin says that statistics are not connected", async ({ page }) => {
  await page.goto("/admin/login/");
  await signIn(page);
  await expect(
    page.getByText("Statistiken är inte ansluten än."),
  ).toBeVisible();

  await page.goto("/admin/statistics/?period=year");
  await expect(
    page.getByRole("heading", { name: "Statistik", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByText("Statistiken är inte ansluten än."),
  ).toBeVisible();
});

test("login works without JavaScript and never puts the code in the URL", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(process.env.APP_ORIGIN + "/admin/login/");
  const submits: { url: string; method: string }[] = [];
  page.on("request", (request) => {
    if (request.isNavigationRequest())
      submits.push({ url: request.url(), method: request.method() });
  });
  await page.getByLabel("Inloggningskod").fill(ownerSignInCode());
  await page.getByRole("button", { name: "Logga in", exact: true }).click();
  // Streamed admin content needs JavaScript to show, so check the session itself.
  await expect(page).toHaveURL(/\/admin\/$/);
  expect(
    (
      await context.request.get(process.env.APP_ORIGIN + "/api/admin/session/")
    ).status(),
  ).toBe(200);
  expect(submits[0].method).toBe("POST");
  expect(submits.every((request) => !request.url.includes("code="))).toBe(true);
  await context.close();
});
