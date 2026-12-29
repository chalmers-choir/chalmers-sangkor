import { expect, mock, test } from "bun:test";

mock.module("server-only", () => ({}));
mock.module("next/server", () => ({ connection: async () => {} }));

test("health reports unavailable with the image's version and environment when the database can't be reached", async () => {
  delete process.env.DATABASE_URL;
  const settings = {
    NODE_ENV: "production",
    APP_VERSION: "1.2.3",
    ENVIRONMENT: "staging",
    APP_ORIGIN: "https://staging.chalmerssangkor.se",
  };
  const original = { ...process.env };
  Object.assign(process.env, settings);
  const { GET } = await import("@/app/api/health/route");

  let response: Response;
  try {
    response = await GET();
  } finally {
    for (const key of Object.keys(settings)) {
      if (original[key] === undefined) delete process.env[key];
      else process.env[key] = original[key];
    }
  }

  expect(response.status).toBe(503);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toEqual({
    status: "unavailable",
    version: "1.2.3",
    environment: "staging",
  });
});
