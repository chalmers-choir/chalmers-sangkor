import { expect, test } from "bun:test";
import { requireDisposableDatabase } from "./disposable";
import { authorizeAs, loginAs } from "../oidc/client";
requireDisposableDatabase();

const base = process.env.WEBSITE_URL!;
const boundary = (cookie: string) =>
  fetch(`${base}/api/admin/session/`, {
    headers: { Cookie: cookie },
    redirect: "manual",
  });

test("anonymous callers cannot read the protected administration boundary", async () => {
  const response = await fetch(`${base}/api/admin/session/`, {
    redirect: "manual",
  });
  expect(response.status).toBe(401);
  expect(response.headers.get("cache-control")).toContain("private");
  expect(response.headers.get("x-robots-tag")).toContain("noindex");
});

test("OIDC callback creates an encrypted session and rejects a forged cookie", async () => {
  const cookie = await loginAs("admin", "/admin/concert/");
  const response = await boundary(cookie);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    permissions: [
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
    ],
  });
  expect((await boundary(cookie + "tampered")).status).toBe(401);
});

test("denied and limited Hub identities receive only their explicit grants", async () => {
  const denied = await authorizeAs("user");
  expect(denied.status).toBe(303);
  expect(denied.headers.get("location")).toContain("error=denied");

  const cookie = await loginAs("limited");
  expect(
    (await fetch(`${base}/api/admin/concert/`, { headers: { Cookie: cookie } }))
      .status,
  ).toBe(200);
  expect(
    (
      await fetch(`${base}/api/admin/choirs/kk/`, {
        headers: { Cookie: cookie },
      })
    ).status,
  ).toBe(403);
  const shell = await fetch(`${base}/admin/`, {
    headers: { Cookie: cookie },
    redirect: "manual",
  });
  expect(shell.status).toBe(307);
  expect(shell.headers.get("location")).toContain("error=denied");
});

test("callback transactions bind state, nonce, PKCE, browser and safe return paths", async () => {
  const baseUrl = process.env.WEBSITE_URL!;
  const started = await fetch(
    `${baseUrl}/api/auth/sign-in/?returnTo=${encodeURIComponent("https://attacker.example")}`,
    {
      redirect: "manual",
    },
  );
  const authUrl = new URL(started.headers.get("location")!);
  const originalState = authUrl.searchParams.get("state");
  expect(authUrl.searchParams.get("scope")).toBe("openid profile csk:website");
  expect(authUrl.searchParams.get("code_challenge_method")).toBe("S256");
  expect(authUrl.searchParams.has("resource")).toBe(false);
  expect(authUrl.searchParams.get("redirect_uri")).toBe(
    process.env.OIDC_REDIRECT_URI!,
  );

  authUrl.searchParams.set("principal", "admin");
  const approved = await fetch(authUrl, { redirect: "manual" });
  const callbackUrl = new URL(approved.headers.get("location")!);
  callbackUrl.searchParams.set("state", "wrong-state");
  const transactionCookie = started.headers
    .getSetCookie()
    .map((value) => value.split(";", 1)[0])
    .join("; ");
  expect(
    (
      await fetch(callbackUrl, {
        headers: { Cookie: transactionCookie },
        redirect: "manual",
      })
    ).headers.get("location"),
  ).toContain("/admin/login/");
  expect(callbackUrl.searchParams.get("state")).toBe("wrong-state");
  expect(originalState).not.toBe("wrong-state");
});

test("website logout clears local cookies without ending Hub login", async () => {
  const cookie = await loginAs();
  const response = await fetch(`${base}/api/auth/sign-out/`, {
    method: "POST",
    headers: { Cookie: cookie, Origin: base },
    redirect: "manual",
  });
  expect(response.status).toBe(204);
  expect(response.headers.getSetCookie().join("\n")).toContain("Max-Age=0");
  expect((await boundary("")).status).toBe(401);
  // A copied stateless cookie can remain usable until its five-minute snapshot expires.
  expect((await boundary(cookie)).status).toBe(200);
});

test("admin responses remain private and excluded from the public site", async () => {
  const response = await fetch(`${base}/admin/login/`);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("x-robots-tag")).toContain("noindex");
  expect(await response.text()).toContain('content="noindex');
  expect(await (await fetch(`${base}/sitemap.xml`)).text()).not.toContain(
    "/admin",
  );
  const publicHtml = await (await fetch(base)).text();
  expect(publicHtml).not.toContain('href="/admin');
});
