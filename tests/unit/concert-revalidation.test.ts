import { afterAll, beforeAll, expect, test } from "bun:test";
import { generateKeyPair, type JWTPayload } from "jose";

import { authorizeRevalidation } from "../../src/features/concerts/revalidation";
import { createRevalidationVerifier } from "../../src/features/concerts/revalidation-settings";
import { startBookieStub } from "../support/bookie-stub";

const audience = "http://127.0.0.1:3012";
let hub: Awaited<ReturnType<typeof startBookieStub>>;
let verify: NonNullable<ReturnType<typeof createRevalidationVerifier>>;

function verifier(issuer: string) {
  return createRevalidationVerifier({
    NODE_ENV: "test",
    ENVIRONMENT: "test",
    APP_ORIGIN: audience,
    BOOKIE_URL: new URL(issuer).origin,
    HUB_ISSUER: issuer,
  })!;
}

beforeAll(async () => {
  hub = await startBookieStub(audience);
  verify = verifier(hub.issuer);
});
afterAll(() => hub.stop());

const bearer = (token: string) => `Bearer ${token}`;

test("a Hub client-credentials token with the revalidation scope is allowed", async () => {
  const token = await hub.token({ scope: "openid api:website.revalidate" });

  expect(await authorizeRevalidation(bearer(token), verify)).toBe("allowed");
});

test("a missing or malformed token is unauthorized", async () => {
  expect(await authorizeRevalidation(null, verify)).toBe("unauthorized");
  expect(await authorizeRevalidation("Bearer nonsense", verify)).toBe(
    "unauthorized",
  );
  expect(
    await authorizeRevalidation(`Basic ${await hub.token()}`, verify),
  ).toBe("unauthorized");
});

test("an expired token is unauthorized", async () => {
  const past = Math.floor(Date.now() / 1000) - 60;
  const token = await hub.token({ iat: past - 300, exp: past });

  expect(await authorizeRevalidation(bearer(token), verify)).toBe(
    "unauthorized",
  );
});

test("a token for another audience or from another issuer is unauthorized", async () => {
  const otherAudience = await hub.token({ aud: "https://bookie.example.test" });
  const otherIssuer = await hub.token({ iss: "https://evil.example.test" });

  expect(await authorizeRevalidation(bearer(otherAudience), verify)).toBe(
    "unauthorized",
  );
  expect(await authorizeRevalidation(bearer(otherIssuer), verify)).toBe(
    "unauthorized",
  );
});

test("a token signed with a key Hub does not publish is unauthorized", async () => {
  const { privateKey } = await generateKeyPair("RS256");
  const forged = await hub.token({}, privateKey);

  expect(await authorizeRevalidation(bearer(forged), verify)).toBe(
    "unauthorized",
  );
});

test("a valid token without the revalidation scope is forbidden", async () => {
  const token = await hub.token({ scope: "api:website.other" });
  const prefixed = await hub.token({ scope: "api:website.revalidate.extra" });

  expect(await authorizeRevalidation(bearer(token), verify)).toBe("forbidden");
  expect(await authorizeRevalidation(bearer(prefixed), verify)).toBe(
    "forbidden",
  );
});

test("the issuer must match exactly; a signed token with a trailing slash is unauthorized", async () => {
  const slashed = await hub.token({ iss: `${hub.issuer}/` });
  expect(await authorizeRevalidation(bearer(slashed), verify)).toBe(
    "unauthorized",
  );
});

test("only a machine access token can revalidate, regardless of the registered caller ID", async () => {
  const newClient = await hub.token({
    sub: "new-service",
    client_id: "new-service",
    azp: "new-service",
  });
  expect(await authorizeRevalidation(bearer(newClient), verify)).toBe(
    "allowed",
  );
  for (const claims of [
    { sub: "user", act: { sub: "bookie-client" }, sid: "session" },
    { sid: "session" },
    { act: { sub: "bookie-client" } },
    { client_id: undefined },
    { azp: "different-service" },
    { jti: undefined },
    { iat: Math.floor(Date.now() / 1000) + 60 },
    { cnf: { jkt: "other-key" } },
  ] satisfies JWTPayload[]) {
    expect(
      await authorizeRevalidation(bearer(await hub.token(claims)), verify),
    ).toBe("unauthorized");
  }
  expect(
    await authorizeRevalidation(
      bearer(await hub.token({}, undefined, "JWT")),
      verify,
    ),
  ).toBe("unauthorized");
});

test("unreachable discovery fails as a service unavailable error, not an invalid token", async () => {
  const unavailable = await startBookieStub(audience);
  const signed = await unavailable.token();
  const issuer = unavailable.issuer;
  await unavailable.stop();
  await expect(
    authorizeRevalidation(bearer(signed), verifier(issuer)),
  ).rejects.toMatchObject({
    code: "hub_unavailable",
  });
});
