import { afterAll, beforeAll, expect, mock, test } from "bun:test";

import openapi from "../../contracts/openapi.json";
import { revalidationScope } from "../../src/features/concerts/revalidation";
import { startBookieStub } from "../support/bookie-stub";

mock.module("server-only", () => ({}));
mock.module("next/server", () => ({ connection: async () => {} }));
let refreshes = 0;
mock.module("@/features/concerts/server", () => ({
  refreshConcerts() {
    refreshes++;
  },
}));

const audience = "http://127.0.0.1:3012";
let hub: Awaited<ReturnType<typeof startBookieStub>>;

beforeAll(async () => {
  hub = await startBookieStub(audience);
});
afterAll(() => hub.stop());

test("the OpenAPI document names every answer of the revalidation route", async () => {
  const { POST } = await import("@/app/api/revalidate/concerts/route");
  const call = async (token?: string) => {
    const response = await POST(
      new Request(`${audience}/api/revalidate/concerts/`, {
        method: "POST",
        headers: token ? { authorization: `Bearer ${token}` } : {},
      }),
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    if (response.status === 401)
      expect(response.headers.get("WWW-Authenticate")).toBe("Bearer");
    if (response.status === 403)
      expect(response.headers.get("WWW-Authenticate")).toBe(
        'Bearer error="insufficient_scope"',
      );
    expect(await response.text()).toBe("");
    return String(response.status);
  };

  delete process.env.REVALIDATION_TOKEN_ISSUER;
  const answers = [await call()];
  process.env.REVALIDATION_TOKEN_ISSUER = hub.issuer;
  const original = process.env.APP_ORIGIN;
  process.env.APP_ORIGIN = audience;
  try {
    answers.push(
      await call(),
      await call(await hub.token({ scope: "api:website.other" })),
      await call(await hub.token()),
    );
  } finally {
    if (original === undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN = original;
  }

  const { responses, security } =
    openapi.paths["/api/revalidate/concerts/"].post;
  expect(answers.toSorted()).toEqual(Object.keys(responses).toSorted());
  expect(security).toEqual([{ hubToken: [revalidationScope] }]);
  expect(refreshes).toBe(1);
});
