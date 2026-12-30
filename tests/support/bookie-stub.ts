import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { exportJWK, generateKeyPair, SignJWT, type JWTPayload } from "jose";

import { bookieFeed } from "./bookie-fixtures";

/**
 * A stand-in for Bookie's website feed and CSK Hub's token issuer, which
 * signs access tokens with a locally generated key.
 *
 * Tests in another process steer it over HTTP:
 * - `PUT /__stub/feed` with a JSON body replaces the feed; `{"down": true}`
 *   makes the feed answer 503.
 * - `POST /__stub/token` with claims returns a signed token. Claims default
 *   to a valid revalidation token for `audience`.
 */
export async function startBookieStub(audience: string, port = 0) {
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "stub", alg: "RS256" };
  const image = await readFile(
    join(import.meta.dir, "../../scripts/media-import/christmas-concert.webp"),
  );
  let feed: unknown = null;
  let origin = "";
  let issuer = "";
  let down = false;

  const server = Bun.serve({
    hostname: "127.0.0.1",
    port,
    async fetch(request): Promise<Response> {
      const { pathname } = new URL(request.url);

      if (pathname === "/api/website/concerts") {
        if (down) return new Response("Unavailable", { status: 503 });
        return Response.json(feed);
      }
      if (/^\/api\/events\/[^/]+\/(image|poster)\//.test(pathname)) {
        return new Response(image, {
          headers: { "content-type": "image/webp" },
        });
      }
      if (pathname === "/api/auth/.well-known/openid-configuration") {
        return Response.json({ issuer, jwks_uri: `${origin}/api/auth/jwks` });
      }
      if (pathname === "/api/auth/jwks") {
        return Response.json({ keys: [jwk] });
      }
      if (pathname === "/__stub/feed" && request.method === "PUT") {
        const body = await request.json();
        down = body?.down === true;
        if (!down) feed = body;
        return new Response(null, { status: 204 });
      }
      if (pathname === "/__stub/token" && request.method === "POST") {
        return new Response(await token(await request.json()));
      }
      return new Response("Not found", { status: 404 });
    },
  });
  origin = `http://127.0.0.1:${server.port}`;
  issuer = `${origin}/api/auth`;
  feed = bookieFeed(origin);

  async function token(
    claims: JWTPayload = {},
    key = privateKey,
    typ = "at+jwt",
  ) {
    const now = Math.floor(Date.now() / 1000);
    const payload: JWTPayload = {
      iss: issuer,
      aud: audience,
      sub: "bookie-client",
      client_id: "bookie-client",
      azp: "bookie-client",
      scope: "api:website.revalidate",
      iat: now,
      exp: now + 300,
      jti: crypto.randomUUID(),
      ...claims,
    };
    return new SignJWT(payload)
      .setProtectedHeader({ alg: "RS256", kid: "stub", typ })
      .sign(key);
  }

  return {
    origin,
    issuer,
    token,
    stop: () => server.stop(true),
  };
}
