import { expect, test } from "bun:test";
import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
const base = process.env.BETTER_AUTH_URL!;
test("concert read, every mutation and preview require owner permission", async () => {
  expect((await fetch(base + "/api/admin/concert/")).status).toBe(401);
  for (const operation of ["save", "publish", "restore", "refresh"]) {
    const response = await fetch(base + "/api/admin/concert/", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: base },
      body: JSON.stringify({ operation, expected: 1 }),
    });
    expect(response.status).toBe(401);
  }
  const preview = await fetch(base + "/admin/concert/preview/", {
    redirect: "manual",
  });
  expect(preview.status).toBe(307);
  expect(preview.headers.get("x-robots-tag")).toContain("noindex");
});
test("authorized concert writes reject stale versions, invalid URLs, timezone-less shows and missing image references", async () => {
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
  const state = await (
    await fetch(base + "/api/admin/concert/", { headers })
  ).json();
  async function save(content: unknown, expected = state.version) {
    return fetch(base + "/api/admin/concert/", {
      method: "POST",
      headers,
      body: JSON.stringify({ operation: "save", expected, content }),
    });
  }
  expect((await save(state.working, state.version + 1)).status).toBe(409);
  expect(
    (await save({ ...state.working, ticketUrl: "javascript:alert(1)" })).status,
  ).toBe(422);
  expect(
    (
      await save({
        ...state.working,
        performances: [{ date: "2026-11-27T20:00:00" }],
      })
    ).status,
  ).toBe(422);
  expect(
    (await save({ ...state.working, image: "/images/missing.webp" })).status,
  ).toBe(422);
  expect(
    (
      await fetch(base + "/api/admin/concert/", {
        method: "POST",
        headers: { ...headers, Origin: "https://other.invalid" },
        body: JSON.stringify({ operation: "restore", expected: state.version }),
      })
    ).status,
  ).toBe(403);
  const publicHtml = await (
    await fetch(base + "/konserter/julkonsert-2026/")
  ).text();
  for (const copy of [
    "Mathias Harms",
    "Maria Karlsson",
    "Lara Willewaldt",
    "Swish eller kontanter",
    "135 kr",
    "Gratis",
    "2026-11-27T20:00:00+01:00",
    "CFFC, Hannah Oliv",
  ])
    expect(publicHtml).toContain(copy);
});

test("a second concert draft remains private when the existing concert is published", async () => {
  const { createDatabase } = await import("../../src/db/client");
  const { publicationStore } = await import("../../src/lib/publication/store");
  const { concertContract, concertId } =
    await import("../../src/lib/concerts/contract");
  const { originalConcert } = await import("../../src/content/concert-import");
  const connection = createDatabase(process.env.DATABASE_URL!);
  try {
    const store = publicationStore(connection.db, "concert", concertContract);
    const fixture = "concert:private-fixture";
    await store.import(
      fixture,
      {
        ...originalConcert,
        slug: "private-fixture",
        title: "Hemlig andra konsert",
      },
      false,
      ["/konserter/private-fixture/"],
    );
    const before = await store.read(fixture);
    const existing = await store.read(concertId);
    await store.publish(concertId, existing.version);
    expect(await store.read(fixture)).toEqual(before);
    expect(await store.published(fixture)).toBeNull();
    await store.refresh(concertId, async () => {});
    expect((await fetch(base + "/konserter/private-fixture/")).status).toBe(
      404,
    );
    expect(await (await fetch(base + "/konserter/")).text()).not.toContain(
      "Hemlig andra konsert",
    );
  } finally {
    await connection.close();
  }
});
