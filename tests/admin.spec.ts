import { expect, test } from "@playwright/test";
import { signInWithHub } from "./oidc/browser";

test("owner signs in, opens private administration and signs out", async ({
  page,
}, testInfo) => {
  await page.goto("/admin/");
  await expect(page).toHaveURL(/\/admin\/login\//);
  await page.screenshot({
    path: `.local/screenshots/${testInfo.project.name}-login.png`,
    fullPage: true,
  });
  await signInWithHub(page);
  await expect(
    page.getByRole("heading", { name: "Administrera webbplatsen" }),
  ).toBeVisible();
  await expect(page.getByText("hub-user-admin", { exact: true })).toHaveCount(
    0,
  );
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
  await page.goto(process.env.WEBSITE_URL + "/admin/login/");
  const submits: { url: string; method: string }[] = [];
  page.on("request", (request) => {
    if (request.isNavigationRequest())
      submits.push({ url: request.url(), method: request.method() });
  });
  await page.getByRole("button", { name: "Logga in med CSK Hub" }).click();
  await page.waitForLoadState();
  expect(submits[0].method).toBe("GET");
  expect(submits.every((request) => !request.url.includes("password="))).toBe(
    true,
  );
  await expect(
    page.getByRole("heading", { name: "Local CSK Hub test issuer" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continue as test Admin" }).click();
  await expect(
    page.getByRole("heading", { name: "Administrera webbplatsen" }),
  ).toBeVisible();
  await context.close();
});
