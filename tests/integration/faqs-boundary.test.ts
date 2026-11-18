import { expect, test } from "bun:test";
import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
const base = process.env.BETTER_AUTH_URL!;
test("FAQ drafts are private, ordered, reimportable and independently published", async () => {
  expect((await fetch(base + "/api/admin/faqs/")).status).toBe(401);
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
    (await fetch(base + "/api/admin/faqs/", { headers })).json();
  const act = async (operation: string, expected: number, content?: unknown) =>
    fetch(base + "/api/admin/faqs/", {
      method: "POST",
      headers,
      body: JSON.stringify({ operation, expected, content }),
    });
  const initial = await read();
  const draft = [...initial.working].reverse();
  draft[0] = { ...draft[0], question: "En ny privat fråga?" };
  expect((await act("save", initial.version, draft)).status).toBe(200);
  expect(await (await fetch(base + "/sok-till-koren/")).text()).not.toContain(
    "En ny privat fråga?",
  );
  const preview = await (
    await fetch(base + "/admin/faqs/preview/", { headers })
  ).text();
  expect(preview).toContain("En ny privat fråga?");
  const choirUrl = base + "/api/admin/choirs/kk/";
  const choir = await (await fetch(choirUrl, { headers })).json();
  const choirAct = (operation: string, expected: number, content?: unknown) =>
    fetch(choirUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({ operation, expected, content }),
    });
  expect(
    (
      await choirAct("save", choir.version, {
        ...choir.working,
        day: "Lördagar",
      })
    ).status,
  ).toBe(200);
  expect(
    await (await fetch(base + "/admin/faqs/preview/", { headers })).text(),
  ).not.toContain("Lördagar");
  const choirDraft = await (await fetch(choirUrl, { headers })).json();
  expect((await choirAct("publish", choirDraft.version)).status).toBe(200);
  expect(await (await fetch(base + "/sok-till-koren/")).text()).toContain(
    "Lördagar",
  );
  expect(
    await (await fetch(base + "/admin/faqs/preview/", { headers })).text(),
  ).toContain("Lördagar");
  const choirPublished = await (await fetch(choirUrl, { headers })).json();
  expect((await choirAct("restore", choirPublished.version)).status).toBe(422);
  const saved = await read();
  const seed = Bun.spawn(
    ["bun", "--preload", "./tests/media/blob-preload.cjs", "scripts/seed.ts"],
    { env: process.env, stdout: "ignore", stderr: "inherit" },
  );
  expect(await seed.exited).toBe(0);
  expect(await read()).toEqual(saved);
  expect((await act("publish", saved.version)).status).toBe(200);
  const publicHtml = await (await fetch(base + "/sok-till-koren/")).text();
  expect(publicHtml).toContain("En ny privat fråga?");
  expect(publicHtml.indexOf("En ny privat fråga?")).toBeLessThan(
    publicHtml.indexOf(draft[1].question),
  );
  const published = await read();
  const refresh = await act("refresh", saved.version);
  expect(refresh.status).toBe(200);
  expect((await refresh.json()).state).toEqual(published);
  expect((await act("restore", published.version)).status).toBe(422);
  expect((await read()).current).toEqual(draft);
  expect((await read()).working).toEqual(draft);
});
