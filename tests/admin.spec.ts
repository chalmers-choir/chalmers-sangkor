import { expect, test } from "@playwright/test";

test("owner signs in, opens private administration and signs out", async ({
  page,
}, testInfo) => {
  await page.goto("/admin/");
  await expect(page).toHaveURL(/\/admin\/login\//);
  await page.screenshot({
    path: `.local/screenshots/${testInfo.project.name}-login.png`,
    fullPage: true,
  });
  await page.getByLabel("E-postadress").fill("owner@example.test");
  await page
    .getByLabel("Lösenord", { exact: true })
    .fill("Disposable owner password 42!");
  await page.getByRole("button", { name: "Logga in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Administrera webbplatsen" }),
  ).toBeVisible();
  await expect(
    page.getByText("owner@example.test", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.locator("header").getByRole("button", { name: "Logga ut" }),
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

test("login never puts credentials in the URL when JavaScript is unavailable", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(process.env.BETTER_AUTH_URL + "/admin/login/");
  const submits: { url: string; method: string }[] = [];
  page.on("request", (request) => {
    if (request.isNavigationRequest())
      submits.push({ url: request.url(), method: request.method() });
  });
  await page.getByLabel("E-postadress").fill("owner@example.test");
  await page
    .getByLabel("Lösenord", { exact: true })
    .fill("Disposable owner password 42!");
  await page.getByRole("button", { name: "Logga in", exact: true }).click();
  await page.waitForLoadState();
  expect(submits[0].method).toBe("POST");
  expect(submits.every((request) => !request.url.includes("password="))).toBe(
    true,
  );
  await context.close();
});
