import { expect, test } from "@playwright/test";

test("signed-out browser reports contain only sanitized diagnostic fields", async ({
  page,
  context,
  baseURL,
}) => {
  const origin = new URL(baseURL!).origin;
  await context.addCookies([
    { name: "browser-report-fixture", value: "private", url: origin },
  ]);
  await page.goto("/admin/login/?fixture=private");
  await expect(
    page.getByRole("textbox", { name: "Inloggningskod" }),
  ).toBeVisible();
  await page.waitForLoadState("networkidle");

  const endpoint = origin + "/api/browser-errors/";
  const responsePromise = page.waitForResponse(
    (response) =>
      response.url() === endpoint && response.request().method() === "POST",
  );
  const reports: unknown[] = [];
  page.on("request", (request) => {
    if (request.url() === endpoint) reports.push(request.postDataJSON());
  });

  await page.evaluate(() => {
    const error = new TypeError("private browser error");
    const filename = location.origin + "/_next/static/chunks/fixture.js";
    const report = () =>
      window.dispatchEvent(
        new ErrorEvent("error", {
          error,
          message: error.message,
          filename,
          lineno: 12,
          colno: 34,
        }),
      );
    report();
    report();
    window.dispatchEvent(
      new PromiseRejectionEvent("unhandledrejection", {
        promise: Promise.resolve(),
        reason: new DOMException("private", "AbortError"),
      }),
    );
  });

  const response = await responsePromise;
  expect(response.status()).toBe(204);
  const headers = await response.request().allHeaders();
  expect(headers.cookie).toBeUndefined();
  expect(headers.referer).toBe(origin + "/");
  expect(reports).toEqual([
    {
      kind: "TypeError",
      asset: expect.any(Number),
      line: 12,
      column: 34,
    },
  ]);
});
