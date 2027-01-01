import { expect, test } from "bun:test";

import { requireDisposableDatabase } from "./disposable";

requireDisposableDatabase();
const base = process.env.APP_ORIGIN!;

test("browser error reports are public, but same-origin JSON and bounded", async () => {
  const endpoint = base + "/api/browser-errors/";
  const headers = { Origin: base, "Content-Type": "application/json" };
  const send = async (body: string, extra: HeadersInit = headers) => {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: extra,
      body,
      redirect: "manual",
    });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).toBe("");
    return response.status;
  };

  const report = JSON.stringify({ kind: "TypeError" });
  expect(await send(report)).toBe(204);
  expect(await send(report, { ...headers, Origin: "https://other.test" })).toBe(
    403,
  );
  expect(await send(report, { "Content-Type": "application/json" })).toBe(403);
  expect(
    await send(report, { ...headers, "Sec-Fetch-Site": "cross-site" }),
  ).toBe(403);
  expect(await send(report, { ...headers, "Content-Type": "text/plain" })).toBe(
    415,
  );
  expect(await send("not JSON")).toBe(400);
  expect(
    await send(JSON.stringify({ kind: "TypeError", message: "private" })),
  ).toBe(400);
  expect(
    await send(JSON.stringify({ kind: "TypeError", asset: 1, line: 2 })),
  ).toBe(400);
  expect(await send(" ".repeat(1025))).toBe(413);

  expect((await fetch(endpoint, { redirect: "manual" })).status).toBe(405);
});
