import { expect, mock, test } from "bun:test";

mock.module("server-only", () => ({}));
mock.module("next/server", () => ({ connection: async () => {} }));

test("health reports unavailable with the image's version when the database can't be reached", async () => {
  delete process.env.DATABASE_URL;
  process.env.APP_VERSION = "1.2.3";
  const { GET } = await import("@/app/api/health/route");

  const response = await GET();

  expect(response.status).toBe(503);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toEqual({
    status: "unavailable",
    version: "1.2.3",
  });
});
