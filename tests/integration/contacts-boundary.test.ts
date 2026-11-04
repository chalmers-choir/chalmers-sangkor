import { expect, test } from "bun:test";
import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
const base = process.env.BETTER_AUTH_URL!;
test("contacts protect drafts, reject conflicts and preserve other units", async () => {
  expect((await fetch(base + "/api/admin/contacts/")).status).toBe(401);
  expect(
    (await fetch(base + "/admin/contacts/preview/", { redirect: "manual" }))
      .status,
  ).toBe(307);
  const login = await fetch(base + "/api/auth/sign-in/email/", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: base },
    body: JSON.stringify({
      email: "owner@example.test",
      password: "Disposable owner password 42!",
    }),
  });
  const headers = {
    "Content-Type": "application/json",
    Origin: base,
    Cookie: login.headers
      .getSetCookie()
      .map((v) => v.split(";")[0])
      .join("; "),
  };
  const read = async () =>
    (await fetch(base + "/api/admin/contacts/", { headers })).json();
  const action = (operation: string, expected: number, content?: unknown) =>
    fetch(base + "/api/admin/contacts/", {
      method: "POST",
      headers,
      body: JSON.stringify({ operation, expected, content }),
    });
  const initial = await read();
  const recruitment = await (
    await fetch(base + "/api/admin/recruitment/", { headers })
  ).json();
  expect(
    (await action("save", initial.version + 1, initial.working)).status,
  ).toBe(409);
  expect(
    (
      await action(
        "save",
        initial.version,
        initial.working.map((c: object) => ({ ...c, purpose: "booking" })),
      )
    ).status,
  ).toBe(422);
  const draft = initial.working.toReversed();
  draft[1].name = "Testbokare";
  expect((await action("save", initial.version, draft)).status).toBe(200);
  const saved = await read();
  const seed = Bun.spawn(
    ["bun", "--preload", "./tests/media/blob-preload.cjs", "scripts/seed.ts"],
    {
      env: process.env,
      stdout: "ignore",
      stderr: "inherit",
    },
  );
  expect(await seed.exited).toBe(0);
  expect(await read()).toEqual(saved);
  expect(await (await fetch(base + "/kontakta-oss/")).text()).not.toContain(
    "Testbokare",
  );
  expect(
    await (await fetch(base + "/admin/contacts/preview/", { headers })).text(),
  ).toContain("Testbokare");
  expect((await action("publish", saved.version)).status).toBe(200);
  expect(
    await (await fetch(base + "/api/admin/recruitment/", { headers })).json(),
  ).toEqual(recruitment);
  expect(await (await fetch(base + "/kontakta-oss/")).text()).toContain(
    "Testbokare",
  );
  expect((await action("restore", (await read()).version)).status).toBe(200);
  const restored = await read();
  expect(restored.current).toEqual(initial.current);
  expect(restored.working).toEqual(draft);
});
