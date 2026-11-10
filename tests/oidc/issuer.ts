import { createHash, randomBytes } from "node:crypto";
import { exportJWK, generateKeyPair, SignJWT } from "jose";

const port = Number(process.env.OIDC_ISSUER_PORT);
const issuer = `http://127.0.0.1:${port}`;
const clientId = process.env.OIDC_CLIENT_ID ?? "chalmers-sangkor-test";
const clientSecret =
  process.env.OIDC_CLIENT_SECRET ?? "disposable-test-client-secret";
const privateKeyAndPublic = await generateKeyPair("RS256");
const publicJwk = await exportJWK(privateKeyAndPublic.publicKey);
publicJwk.kid = "csk-test-issuer-1";
publicJwk.use = "sig";
publicJwk.alg = "RS256";

const codes = new Map<
  string,
  {
    subject: string;
    principal: string;
    redirectUri: string;
    challenge: string;
    nonce: string;
    permissionAge: number;
  }
>();
const tokens = new Map<
  string,
  { subject: string; principal: string; permissionAge: number }
>();
const userinfoChecks = new Map<string, number>();
const permissionOverrides = new Map<string, string[]>();
let userinfoUnavailable = false;

function html(params: URLSearchParams) {
  const hidden = [...params]
    .map(
      ([key, value]) =>
        `<input type="hidden" name="${key}" value="${escape(value)}">`,
    )
    .join("");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Local Hub test issuer</title><body><main><h1>Local CSK Hub test issuer</h1><p>This isolated local issuer does not authenticate real accounts.</p>${[
    ["admin", "Continue as test Admin"],
    ["limited", "Continue as limited editor"],
    ["user", "Continue as ordinary User"],
  ]
    .map(
      ([principal, label]) =>
        `<form method="get" action="/authorize">${hidden}<input type="hidden" name="principal" value="${principal}"><button>${label}</button></form>`,
    )
    .join("")}</main></body></html>`;
}

function escape(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;");
}

function permissions(principal: string) {
  if (principal === "admin")
    return [
      "website.access",
      "front-page.manage",
      "banner.manage",
      "choir.manage",
      "concert.manage",
      "recruitment.manage",
      "contacts.manage",
      "faq.manage",
      "media.upload",
      "media.manage",
    ];
  if (principal === "limited") return ["concert.manage", "media.upload"];
  return [];
}

const server = Bun.serve({
  hostname: "127.0.0.1",
  port,
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/.well-known/openid-configuration")
      return Response.json({
        issuer,
        authorization_endpoint: `${issuer}/authorize`,
        token_endpoint: `${issuer}/token`,
        userinfo_endpoint: `${issuer}/userinfo`,
        jwks_uri: `${issuer}/jwks`,
        revocation_endpoint: `${issuer}/revoke`,
        response_types_supported: ["code"],
        subject_types_supported: ["public"],
        id_token_signing_alg_values_supported: ["RS256"],
        scopes_supported: ["openid", "profile", "csk:website"],
        grant_types_supported: ["authorization_code"],
        token_endpoint_auth_methods_supported: ["client_secret_basic"],
        code_challenge_methods_supported: ["S256"],
      });
    if (url.pathname === "/jwks") return Response.json({ keys: [publicJwk] });
    if (url.pathname === "/authorize" && request.method === "GET") {
      const redirectUri = url.searchParams.get("redirect_uri");
      const state = url.searchParams.get("state");
      const nonce = url.searchParams.get("nonce");
      const challenge = url.searchParams.get("code_challenge");
      if (
        url.searchParams.get("client_id") !== clientId ||
        url.searchParams.get("response_type") !== "code" ||
        !url.searchParams.get("scope")?.split(" ").includes("openid") ||
        url.searchParams.get("scope")?.split(" ").includes("offline_access") ||
        url.searchParams.has("resource") ||
        !redirectUri ||
        !redirectUri.endsWith("/api/auth/callback/") ||
        !state ||
        !nonce ||
        !challenge ||
        url.searchParams.get("code_challenge_method") !== "S256"
      )
        return new Response("Invalid test authorization request", {
          status: 400,
        });
      const principal = url.searchParams.get("principal");
      if (!principal)
        return new Response(html(url.searchParams), {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
          },
        });
      if (!["admin", "limited", "user"].includes(principal))
        return new Response("Unknown test principal", { status: 400 });
      const code = randomBytes(32).toString("base64url");
      const subject = `hub-user-${principal}`;
      const permissionAge = Number(url.searchParams.get("permission_age") ?? 0);
      if (
        !Number.isInteger(permissionAge) ||
        permissionAge < 0 ||
        permissionAge > 86_400
      )
        return new Response("Invalid permission age", { status: 400 });
      codes.set(code, {
        subject,
        principal,
        redirectUri,
        challenge,
        nonce,
        permissionAge,
      });
      const callback = new URL(redirectUri);
      callback.searchParams.set("code", code);
      callback.searchParams.set("state", state);
      return new Response(null, {
        status: 302,
        headers: { Location: callback.href },
      });
    }
    if (url.pathname === "/token" && request.method === "POST") {
      const authorization = request.headers.get("authorization") ?? "";
      const [scheme, credentials] = authorization.split(" ");
      let decoded = "";
      try {
        decoded = atob(credentials ?? "");
      } catch {}
      const form = new URLSearchParams(await request.text());
      let requestClient = "",
        requestSecret = "";
      try {
        [requestClient, requestSecret] = decoded
          .split(":")
          .map((part) => decodeURIComponent(part.replaceAll("+", " ")));
      } catch {
        /* Malformed credentials fail the comparison below. */
      }
      if (
        scheme !== "Basic" ||
        requestClient !== clientId ||
        requestSecret !== clientSecret ||
        form.get("grant_type") !== "authorization_code"
      )
        return Response.json({ error: "invalid_client" }, { status: 401 });
      const code = form.get("code") ?? "";
      const transaction = codes.get(code);
      codes.delete(code);
      if (
        !transaction ||
        transaction.redirectUri !== form.get("redirect_uri") ||
        !form.get("code_verifier") ||
        createHash("sha256")
          .update(form.get("code_verifier")!)
          .digest("base64url") !== transaction.challenge
      )
        return Response.json({ error: "invalid_grant" }, { status: 400 });
      const accessToken = randomBytes(32).toString("base64url");
      const now = Math.floor(Date.now() / 1000);
      const idToken = await new SignJWT({ nonce: transaction.nonce })
        .setProtectedHeader({ alg: "RS256", kid: "csk-test-issuer-1" })
        .setIssuer(issuer)
        .setAudience(clientId)
        .setSubject(transaction.subject)
        .setIssuedAt(now)
        .setExpirationTime(now + 3600)
        .sign(privateKeyAndPublic.privateKey);
      tokens.set(accessToken, {
        subject: transaction.subject,
        principal: transaction.principal,
        permissionAge: transaction.permissionAge,
      });
      return Response.json({
        access_token: accessToken,
        token_type: "Bearer",
        expires_in: 3600,
        scope: "openid profile csk:website",
        id_token: idToken,
      });
    }
    if (url.pathname === "/userinfo" && request.method === "GET") {
      const token = request.headers
        .get("authorization")
        ?.replace(/^Bearer /, "");
      const identity = token ? tokens.get(token) : undefined;
      if (!identity)
        return Response.json({ error: "invalid_token" }, { status: 401 });
      if (userinfoUnavailable)
        return Response.json(
          { error: "temporarily_unavailable" },
          { status: 503 },
        );
      userinfoChecks.set(
        identity.principal,
        (userinfoChecks.get(identity.principal) ?? 0) + 1,
      );
      const response = Response.json({
        sub: identity.subject,
        name: identity.principal,
        ["https://chalmerssangkor.se/claims/authorization"]: {
          version: 1,
          application: "chalmerssangkor.se",
          checked_at: Math.floor(Date.now() / 1000) - identity.permissionAge,
          permissions:
            permissionOverrides.get(identity.principal) ??
            permissions(identity.principal),
        },
      });
      identity.permissionAge = 0;
      return response;
    }
    if (url.pathname === "/revoke" && request.method === "POST") {
      const form = new URLSearchParams(await request.text());
      tokens.delete(form.get("token") ?? "");
      return new Response(null, { status: 200 });
    }
    if (
      url.pathname.startsWith("/test/") &&
      process.env.EXPOSE_TESTING_API === "1"
    ) {
      if (url.pathname === "/test/stats") {
        const principal = url.searchParams.get("principal") ?? "admin";
        return Response.json({
          userinfoChecks: userinfoChecks.get(principal) ?? 0,
        });
      }
      if (url.pathname === "/test/permissions" && request.method === "POST") {
        const body = (await request.json()) as {
          principal?: string;
          permissions?: unknown;
        };
        if (
          !body.principal ||
          !Array.isArray(body.permissions) ||
          body.permissions.some((permission) => typeof permission !== "string")
        )
          return Response.json(
            { error: "Invalid fixture input" },
            { status: 400 },
          );
        permissionOverrides.set(body.principal, body.permissions as string[]);
        return new Response(null, { status: 204 });
      }
      if (url.pathname === "/test/unavailable" && request.method === "POST") {
        userinfoUnavailable = url.searchParams.get("enabled") === "true";
        return new Response(null, { status: 204 });
      }
      if (url.pathname === "/test/revoke" && request.method === "POST") {
        const body = (await request.json()) as { principal?: string };
        for (const [token, identity] of tokens)
          if (identity.principal === body.principal) tokens.delete(token);
        return new Response(null, { status: 204 });
      }
    }
    return new Response("Not found", { status: 404 });
  },
});

console.log(`Local OIDC issuer listening on ${server.url}`);
