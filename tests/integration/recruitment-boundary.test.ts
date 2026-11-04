import { expect, test } from "bun:test";
import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
const base = process.env.BETTER_AUTH_URL!;
test("recruitment boundaries protect drafts and publish and restore one joint round", async () => {
  expect((await fetch(base + "/api/admin/recruitment/")).status).toBe(401);
  for (const operation of ["save", "publish", "restore", "refresh"]) {
    expect(
      (
        await fetch(base + "/api/admin/recruitment/", {
          method: "POST",
          headers: { "Content-Type": "application/json", Origin: base },
          body: JSON.stringify({ operation, expected: 1 }),
        })
      ).status,
    ).toBe(401);
  }
  const preview = await fetch(base + "/admin/recruitment/preview/", {
    redirect: "manual",
  });
  expect(preview.status).toBe(307);
  expect(preview.headers.get("x-robots-tag")).toContain("noindex");
  const login = await fetch(base + "/api/auth/sign-in/email/", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: base },
    body: JSON.stringify({
      email: "owner@example.test",
      password: "Disposable owner password 42!",
    }),
  });
  const cookie = login.headers
    .getSetCookie()
    .map((v) => v.split(";")[0])
    .join("; ");
  const headers = {
    "Content-Type": "application/json",
    Origin: base,
    Cookie: cookie,
  };
  const read = async () =>
    (await fetch(base + "/api/admin/recruitment/", { headers })).json();
  const action = async (
    operation: string,
    expected: number,
    content?: unknown,
  ) =>
    fetch(base + "/api/admin/recruitment/", {
      method: "POST",
      headers,
      body: JSON.stringify({ operation, expected, content }),
    });
  const initial = await read();
  const concertBefore = await (
    await fetch(base + "/api/admin/concert/", { headers })
  ).json();
  expect(
    (
      await action("save", initial.version, {
        ...initial.working,
        applicationUrl: "javascript:alert(1)",
      })
    ).status,
  ).toBe(422);
  expect(
    (await action("save", initial.version + 1, initial.working)).status,
  ).toBe(409);
  // Drafts can be incomplete, but the selected mode needs a URL to publish.
  expect(
    (
      await action("save", initial.version, {
        ...initial.working,
        status: "open",
        applicationUrl: "",
      })
    ).status,
  ).toBe(200);
  const incomplete = await read();
  expect((await action("publish", incomplete.version)).status).toBe(422);
  const draft = {
    ...initial.working,
    status: "open",
    semester: "Vårterminen 2027",
    applicationText: "Välkommen till vår gemensamma ansökan.",
    applicationUrl: "https://example.com/apply",
  };
  expect((await action("save", incomplete.version, draft)).status).toBe(200);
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
  expect(await (await fetch(base + "/sok-till-koren/")).text()).not.toContain(
    "Vårterminen 2027",
  );
  const draftPreview = await fetch(base + "/admin/recruitment/preview/", {
    headers,
  });
  expect(await draftPreview.text()).toContain("Vårterminen 2027");
  expect((await action("publish", (await read()).version)).status).toBe(200);
  expect(
    await (await fetch(base + "/api/admin/concert/", { headers })).json(),
  ).toEqual(concertBefore);
  for (const path of ["/", "/om-oss/", "/sok-till-koren/"]) {
    const html = await (await fetch(base + path)).text();
    expect(html).toContain("Vårterminen 2027");
    expect(html).toContain("Ansökan är öppen");
  }
  expect(await (await fetch(base + "/sok-till-koren/")).text()).toContain(
    "https://example.com/apply",
  );
  expect((await action("restore", (await read()).version)).status).toBe(200);
  const restored = await read();
  expect(restored.working.semester).toBe("Vårterminen 2027");
  expect(restored.current.status).toBe("closed");
  expect(await (await fetch(base + "/")).text()).toContain("Ansökan är stängd");
});
