import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
import { expect, test } from "bun:test";
const base = process.env.BETTER_AUTH_URL!;
test("anonymous callers cannot read the owner administration boundary", async () => {
  const response = await fetch(`${base}/api/admin/session/`, {
    redirect: "manual",
  });
  expect(response.status).toBe(401);
  expect(response.headers.get("cache-control")).toContain("private");
  expect(response.headers.get("x-robots-tag")).toContain("noindex");
});

const email = "owner@example.test";
const password = "Disposable owner password 42!";
async function post(path: string, body: unknown, cookie = "") {
  return fetch(`${base}/api/auth/${path}/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: base,
      Cookie: cookie,
    },
    body: JSON.stringify(body),
  });
}
async function login(identity = email, secret = password) {
  const response = await post("sign-in/email", {
    email: identity,
    password: secret,
  });
  expect(response.status).toBe(200);
  return response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");
}
async function boundary(cookie: string) {
  return fetch(`${base}/api/admin/session/`, {
    headers: { Cookie: cookie },
    redirect: "manual",
  });
}

test("public registration and wrong-password login are rejected", async () => {
  expect(
    (
      await post("sign-up/email", {
        email: "stranger@example.test",
        name: "Stranger",
        password,
      })
    ).status,
  ).toBe(400);
  expect(
    (
      await post("sign-in/email", {
        email,
        password: "Incorrect disposable password",
      })
    ).status,
  ).toBe(401);
});

test("owner session is validated, forged cookies fail and logout revokes the session", async () => {
  const cookie = await login();
  expect((await boundary(cookie)).status).toBe(200);
  expect((await boundary(cookie + "tampered")).status).toBe(401);
  expect((await post("sign-out", {}, cookie)).status).toBe(200);
  expect((await boundary(cookie)).status).toBe(401);
});

test("authenticated identities without website permission are denied", async () => {
  // Fixture arrangement only; assertions stay at the HTTP boundary.
  const { createDatabase } = await import("../../src/db/client");
  const { user, account } = await import("../../src/db/schema");
  const { hashPassword } = await import("better-auth/crypto");
  const { randomUUID } = await import("node:crypto");
  const { db, close } = createDatabase(process.env.DATABASE_URL!);
  try {
    const id = randomUUID();
    const identity = `${id}@example.test`;
    await db
      .insert(user)
      .values({ id, name: "Test non-owner", email: identity });
    await db.insert(account).values({
      id: randomUUID(),
      accountId: id,
      providerId: "credential",
      userId: id,
      password: await hashPassword(password),
    });
    const cookie = await login(identity);
    expect((await boundary(cookie)).status).toBe(403);
    expect(
      (
        await fetch(`${base}/api/admin/concert/`, {
          headers: { Cookie: cookie },
        })
      ).status,
    ).toBe(403);
    for (const operation of ["save", "publish", "restore", "refresh"]) {
      expect(
        (
          await fetch(`${base}/api/admin/concert/`, {
            method: "POST",
            headers: {
              Cookie: cookie,
              Origin: base,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ operation, expected: 1 }),
          })
        ).status,
      ).toBe(403);
    }
    expect(
      (
        await fetch(`${base}/admin/concert/preview/`, {
          headers: { Cookie: cookie },
          redirect: "manual",
        })
      ).status,
    ).toBe(307);
    for (const path of [
      "/api/admin/media/",
      "/api/admin/media/796c8ea8-9d3d-4e69-8c91-81e01525e001/",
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
    expect(
      (
        await fetch(base + "/api/admin/media/upload/", {
          method: "POST",
          headers: {
            Cookie: cookie,
            Origin: base,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            type: "blob.generate-client-token",
            payload: {},
          }),
        })
      ).status,
    ).toBe(403);
    const page = await fetch(`${base}/admin/`, {
      headers: { Cookie: cookie },
      redirect: "manual",
    });
    expect(page.status).toBe(307);
    expect(page.headers.get("location")).toContain("/admin/login/");
  } finally {
    await close();
  }
});

test("expired sessions are denied even when the browser retains the signed cookie", async () => {
  const cookie = await login();
  const { createDatabase } = await import("../../src/db/client");
  const { session, user } = await import("../../src/db/schema");
  const { eq } = await import("drizzle-orm");
  const { db, close } = createDatabase(process.env.DATABASE_URL!);
  try {
    // Arrange clock expiry in the real session store, without inspecting results.
    await db
      .update(session)
      .set({ expiresAt: new Date("2000-01-01T00:00:00Z") })
      .where(
        eq(
          session.userId,
          db.select({ id: user.id }).from(user).where(eq(user.email, email)),
        ),
      );
    expect((await boundary(cookie)).status).toBe(401);
  } finally {
    await close();
  }
});

test("password recovery rejects the old password and revokes outstanding sessions", async () => {
  const cookie = await login();
  const replacement = "Disposable replacement password 43!";
  async function reset(secret: string) {
    const child = Bun.spawn(
      ["bun", "scripts/owner.ts", "reset-password", email, "--password-stdin"],
      {
        stdin: new TextEncoder().encode(secret + "\n"),
        stdout: "pipe",
        stderr: "pipe",
      },
    );
    const output =
      (await new Response(child.stdout).text()) +
      (await new Response(child.stderr).text());
    expect(output).not.toContain(secret);
    expect(await child.exited, output).toBe(0);
  }
  try {
    await reset(replacement);
    expect((await boundary(cookie)).status).toBe(401);
    expect((await post("sign-in/email", { email, password })).status).toBe(401);
    expect((await boundary(await login(email, replacement))).status).toBe(200);
  } finally {
    await reset(password);
  }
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
