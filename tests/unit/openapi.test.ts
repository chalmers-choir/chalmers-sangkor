import { afterAll, beforeAll, expect, mock, test } from "bun:test";

import openapi from "../../contracts/openapi.json";
import { revalidationScope } from "../../src/features/concerts/revalidation";
import { startBookieStub } from "../support/bookie-stub";

mock.module("server-only", () => ({}));
mock.module("next/server", () => ({ connection: async () => {} }));
mock.module("@/features/concerts/server", () => ({ refreshConcerts() {} }));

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
      new Request(`${audience}/api/revalidate/concerts`, {
        method: "POST",
        headers: token ? { authorization: `Bearer ${token}` } : {},
      }),
    );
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
    openapi.paths["/api/revalidate/concerts"].post;
  expect(answers.toSorted()).toEqual(Object.keys(responses).toSorted());
  expect(security).toEqual([{ hubToken: [revalidationScope] }]);
});
