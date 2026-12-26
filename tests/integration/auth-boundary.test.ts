import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
import { expect, test } from "bun:test";
import { authCookies, sessionCookie } from "../../src/lib/auth/cookie-settings";
import {
  cookieFrom,
  ownerEmail,
  ownerSignInCode,
  postSignIn,
  signInOwner,
} from "./owner-session";

const base = process.env.APP_ORIGIN!;
test("anonymous callers cannot read the owner administration boundary", async () => {
  const response = await fetch(`${base}/api/admin/session/`, {
    redirect: "manual",
  });
  expect(response.status).toBe(401);
  expect(response.headers.get("cache-control")).toContain("private");
  expect(response.headers.get("x-robots-tag")).toContain("noindex");
});

async function boundary(cookie: string) {
  return fetch(`${base}/api/admin/session/`, {
    headers: { Cookie: cookie },
    redirect: "manual",
  });
}

async function withDatabase<T>(
  work: (
    db: ReturnType<typeof import("../../src/db/client").createDatabase>["db"],
  ) => Promise<T>,
) {
  // Fixture arrangement only; assertions stay at the HTTP boundary.
  const { createDatabase } = await import("../../src/db/client");
  const { db, close } = createDatabase(process.env.DATABASE_URL!);
  try {
    return await work(db);
  } finally {
    await close();
  }
}

async function ownerCommand(action: string) {
  const child = Bun.spawn(["bun", "scripts/owner.ts", action, ownerEmail], {
    stdout: "pipe",
    stderr: "pipe",
  });
  expect(await child.exited).toBe(0);
}

test("unknown, malformed and cross-origin sign-in attempts are rejected", async () => {
  expect((await postSignIn("ZZZZ-ZZZZ-ZZZZ")).status).toBe(401);
  expect((await postSignIn("not a code")).status).toBe(401);
  const code = await ownerSignInCode();
  const crossSite = await fetch(`${base}/api/admin/sign-in/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://attacker.example",
    },
    body: JSON.stringify({ code }),
  });
  expect(crossSite.status).toBe(403);
  expect(crossSite.headers.getSetCookie()).toHaveLength(0);
  // Codes are case- and separator-insensitive, and the rejected attempt left it valid.
  const response = await postSignIn(code.toLowerCase().replaceAll("-", " "));
  expect(response.status).toBe(200);
  expect(response.headers.get("set-cookie")).toContain("HttpOnly");
  expect(response.headers.get("set-cookie")).toContain("SameSite=Lax");
});

test("development sign-in does not exist in a production build", async () => {
  const response = await fetch(`${base}/api/admin/dev-sign-in/`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: base },
    body: JSON.stringify({ role: "owner" }),
  });
  expect(response.status).toBe(404);
  expect(response.headers.getSetCookie()).toHaveLength(0);
});

test("a sign-in code works once, is replaced by a newer code and expires", async () => {
  const code = await ownerSignInCode();
  expect((await postSignIn(code)).status).toBe(200);
  expect((await postSignIn(code)).status).toBe(401);

  const replaced = await ownerSignInCode();
  const current = await ownerSignInCode();
  expect((await postSignIn(replaced)).status).toBe(401);

  const { adminSignInCode } = await import("../../src/db/schema");
  await withDatabase((db) =>
    db
      .update(adminSignInCode)
      .set({ expiresAt: new Date("2000-01-01T00:00:00Z") }),
  );
  expect((await postSignIn(current)).status).toBe(401);
});

test("owner session is validated, forged cookies fail and logout revokes the session", async () => {
  const cookie = await signInOwner();
  expect((await boundary(cookie)).status).toBe(200);
  expect((await boundary(cookie + "tampered")).status).toBe(401);
  expect(cookie).toStartWith("chalmers-sangkor_session=");
  expect((await boundary(cookie + "; " + cookie)).status).toBe(401);
  const signOut = (origin: string) =>
    fetch(`${base}/api/admin/sign-out/`, {
      method: "POST",
      headers: { Cookie: cookie, Origin: origin },
    });
  expect((await signOut("https://attacker.example")).status).toBe(403);
  expect((await boundary(cookie)).status).toBe(200);
  expect((await signOut(base)).status).toBe(200);
  expect((await boundary(cookie)).status).toBe(401);
});

test("authenticated identities without website permission are denied", async () => {
  const { adminActor } = await import("../../src/db/schema");
  const { startSession } = await import("../../src/lib/auth/credentials");
  const { randomUUID } = await import("node:crypto");
  const { token, expiresAt } = await withDatabase(async (db) => {
    const [actor] = await db
      .insert(adminActor)
      .values({
        providerIssuer: "test:non-owner",
        providerSubject: randomUUID(),
        displayName: "Test non-owner",
      })
      .returning({ id: adminActor.id });
    return startSession(db, actor.id);
  });
  const cookie = sessionCookie(token, expiresAt).split(";")[0];
  expect((await boundary(`sangkor_admin=${token}`)).status).toBe(401);
  expect((await boundary(cookie)).status).toBe(403);
  expect(
    (
      await fetch(`${base}/admin/faqs/preview/`, {
        headers: { Cookie: cookie },
        redirect: "manual",
      })
    ).status,
  ).toBe(307);
  for (const path of [
    "/api/admin/media/",
    "/api/admin/media/42c8ea8a-9d3d-4e69-8c91-81e01525e001/",
  ]) {
    expect(
      (await fetch(base + path, { headers: { Cookie: cookie } })).status,
    ).toBe(403);
  }
  for (const operation of ["prepare", "metadata", "recover", "remove"]) {
    expect(
      (
        await fetch(base + "/api/admin/media/", {
          method: "POST",
          headers: {
            Cookie: cookie,
            Origin: base,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ operation }),
        })
      ).status,
    ).toBe(403);
  }
  const page = await fetch(`${base}/admin/`, {
    headers: { Cookie: cookie },
    redirect: "manual",
  });
  expect(page.status).toBe(307);
  expect(page.headers.get("location")).toContain("/admin/login/");
});

test("admin sign-in keeps the requested page on a failed Hub attempt", async () => {
  const destination = "/admin/pages/choirs/kk/?view=preview";
  const response = await fetch(base + destination, { redirect: "manual" });
  const login = new URL(response.headers.get("location") ?? "", base);
  expect(response.status).toBe(307);
  expect(login.pathname).toBe("/admin/login/");
  expect(login.searchParams.get("returnTo")).toBe(destination);

  const state = "s".repeat(43);
  const cookies = authCookies();
  const transaction = cookies.seal("login", {
    transaction: {
      verifier: "v".repeat(43),
      state,
      nonce: "n".repeat(43),
      startedAt: Date.now(),
    },
    returnTo: destination,
  });
  const callback = await fetch(
    base +
      "/api/admin/oidc/callback/?" +
      new URLSearchParams({ state, error: "access_denied" }),
    {
      headers: { Cookie: `${cookies.name("login")}=${transaction}` },
      redirect: "manual",
    },
  );
  const retry = new URL(callback.headers.get("location") ?? "", base);
  expect(callback.status).toBe(303);
  expect(retry.pathname).toBe("/admin/login/");
  expect(retry.searchParams.get("hub")).toBe("failed");
  expect(retry.searchParams.get("returnTo")).toBe(destination);
  expect(callback.headers.getSetCookie()[0]).toContain("Max-Age=0");
  const tampered = await fetch(
    base +
      "/api/admin/oidc/callback/?" +
      new URLSearchParams({ state, error: "access_denied" }),
    {
      headers: { Cookie: `${cookies.name("login")}=${transaction}tampered` },
      redirect: "manual",
    },
  );
  expect(
    new URL(tampered.headers.get("location")!, base).searchParams.get(
      "returnTo",
    ),
  ).toBeNull();
});

test("Hub sessions require a website grant from the configured issuer", async () => {
  const { adminActor } = await import("../../src/db/schema");
  const { startSession } = await import("../../src/lib/auth/credentials");
  const { randomUUID } = await import("node:crypto");
  const [legacy, granted, wrongIssuer] = await withDatabase(async (db) => {
    const [hubActor, otherActor] = await db
      .insert(adminActor)
      .values([
        {
          providerIssuer: process.env.OIDC_ISSUER!,
          providerSubject: randomUUID(),
          displayName: "Hub member",
        },
        {
          providerIssuer: "https://another-hub.example.test/api/auth",
          providerSubject: randomUUID(),
          displayName: "Other Hub member",
        },
      ])
      .returning({ id: adminActor.id });

    return Promise.all([
      startSession(db, hubActor.id),
      startSession(db, hubActor.id, { hubAuthorized: true }),
      startSession(db, otherActor.id, { hubAuthorized: true }),
    ]);
  });

  const cookie = (session: { token: string; expiresAt: Date }) =>
    sessionCookie(session.token, session.expiresAt).split(";")[0];
  expect((await boundary(cookie(legacy))).status).toBe(403);
  expect((await boundary(cookie(granted))).status).toBe(200);
  expect((await boundary(cookie(wrongIssuer))).status).toBe(403);
});

test("expired sessions are denied even when the browser retains the cookie", async () => {
  const cookie = await signInOwner();
  const { adminSession } = await import("../../src/db/schema");
  await withDatabase((db) =>
    db
      .update(adminSession)
      .set({ expiresAt: new Date("2000-01-01T00:00:00Z") }),
  );
  expect((await boundary(cookie)).status).toBe(401);
});

test("revoking owner sessions ends every session and outstanding code", async () => {
  const cookie = await signInOwner();
  const code = await ownerSignInCode();
  await ownerCommand("revoke-sessions");
  expect((await boundary(cookie)).status).toBe(401);
  expect((await postSignIn(code)).status).toBe(401);
  expect(
    (await boundary(cookieFrom(await postSignIn(await ownerSignInCode()))))
      .status,
  ).toBe(200);
});

test("admin is private, unindexed and absent from public sitemap/navigation/prefetch", async () => {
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

test("owners read the release notes in both languages, others are sent to sign in", async () => {
  const visit = async (path: string, cookie = "") =>
    fetch(base + path, { headers: { Cookie: cookie }, redirect: "manual" });
  expect((await visit("/changelog/")).status).toBe(307);

  const cookie = await signInOwner();
  const swedish = await (await visit("/changelog/", cookie)).text();
  expect(swedish).toContain("Bilderna lagras nu hos körens egen");
  const english = await (await visit("/changelog/?lang=en", cookie)).text();
  expect(english).toContain("Images now use the choir’s own storage service.");
  // The overview always links to the history; an announcement needs notes for this version.
  expect(await (await visit("/admin/", cookie)).text()).toContain(
    "Versionshistorik",
  );
});

test("login transactions are consumed once and logout replay affects only matching Hub sessions", async () => {
  const { consumeLogin, revokeHubSessions, ensureLoginNotRevoked } =
    await import("../../src/lib/auth/replay");
  const { adminActor } = await import("../../src/db/schema");
  const { startSession } = await import("../../src/lib/auth/credentials");
  const issuer = process.env.OIDC_ISSUER!;
  const sub = crypto.randomUUID();
  const sid = crypto.randomUUID();
  const cookie = (session: { token: string; expiresAt: Date }) =>
    sessionCookie(session.token, session.expiresAt).split(";")[0];
  const digest = crypto.randomUUID();
  const results = await withDatabase((db) =>
    Promise.all([
      consumeLogin(db, digest, Date.now() + 60_000),
      consumeLogin(db, digest, Date.now() + 60_000),
    ]),
  );
  expect(results.sort()).toEqual([false, true]);

  const [target, otherSid, otherIssuer] = await withDatabase(async (db) => {
    const [actor, other] = await db
      .insert(adminActor)
      .values([
        { providerIssuer: issuer, providerSubject: sub, displayName: "Target" },
        {
          providerIssuer: "https://other.example.test",
          providerSubject: sub,
          displayName: "Other",
        },
      ])
      .returning({ id: adminActor.id });
    return Promise.all([
      startSession(db, actor.id, { hubAuthorized: true, hubSessionId: sid }),
      startSession(db, actor.id, {
        hubAuthorized: true,
        hubSessionId: crypto.randomUUID(),
      }),
      startSession(db, other.id, { hubAuthorized: true, hubSessionId: sid }),
    ]);
  });
  const emergency = await signInOwner();
  const event = {
    issuer,
    subject: sub,
    sid,
    jti: crypto.randomUUID(),
    issuedAt: Date.now(),
  };
  expect(await withDatabase((db) => revokeHubSessions(db, event))).toBe(1);
  expect(await withDatabase((db) => revokeHubSessions(db, event))).toBe(0);
  const attempt = (startedAt: number, targetSid: string) =>
    withDatabase((db) =>
      db.transaction((tx) =>
        ensureLoginNotRevoked(
          tx,
          { issuer, subject: sub, sid: targetSid },
          startedAt,
        ),
      ),
    );
  await expect(attempt(event.issuedAt - 1000, sid)).rejects.toThrow(
    "Login revoked",
  );
  await attempt(event.issuedAt + 1000, sid);
  await attempt(event.issuedAt - 1000, crypto.randomUUID());
  expect((await boundary(cookie(target))).status).toBe(401);
  expect((await boundary(cookie(otherSid))).status).toBe(200);
  expect((await boundary(cookie(otherIssuer))).status).toBe(403);
  expect((await boundary(emergency)).status).toBe(200);

  const subjectEvent = {
    issuer,
    subject: sub,
    jti: crypto.randomUUID(),
    issuedAt: Date.now(),
  };
  expect(await withDatabase((db) => revokeHubSessions(db, subjectEvent))).toBe(
    1,
  );
  expect((await boundary(cookie(otherSid))).status).toBe(401);
  expect((await boundary(emergency)).status).toBe(200);
});

test("backchannel logout rejects malformed or duplicate token fields before discovery", async () => {
  for (const body of [
    "",
    "logout_token=",
    "logout_token=one&logout_token=two",
  ]) {
    const result = await fetch(base + "/api/admin/oidc/backchannel-logout/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    expect(result.status).toBe(400);
  }
});
