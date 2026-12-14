import { expect, test } from "bun:test";
import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
import { signInOwner } from "./owner-session";

const base = process.env.SITE_URL!;
test("concert read, every mutation and preview require owner permission", async () => {
  expect((await fetch(base + "/api/admin/concerts/")).status).toBe(401);
  for (const operation of [
    "create",
    "save",
    "publish",
    "hide",
    "show",
    "restore",
    "refresh",
  ]) {
    const response = await fetch(base + "/api/admin/concerts/", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: base },
      body: JSON.stringify({ operation, expected: 1 }),
    });
    expect(response.status).toBe(401);
  }
  const preview = await fetch(base + "/admin/concerts/preview/", {
    redirect: "manual",
  });
  expect(preview.status).toBe(307);
  expect(preview.headers.get("x-robots-tag")).toContain("noindex");
});
test("authorized concert writes reject stale versions, invalid URLs and timezone-less shows; invalid images are rejected", async () => {
  const cookie = await signInOwner();
  const headers = {
    "Content-Type": "application/json",
    Origin: base,
    Cookie: cookie,
  };
  const state = await (
    await fetch(base + "/api/admin/concerts/", { headers })
  ).json();
  async function save(content: unknown, expected = state.version) {
    return fetch(base + "/api/admin/concerts/", {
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
  const imageAttempt = await save({
    ...state.working,
    image: "/images/missing.webp",
  });
  expect(imageAttempt.status).toBe(422);
  expect(
    (
      await fetch(base + "/api/admin/concerts/", {
        method: "POST",
        headers: { ...headers, Origin: "https://other.invalid" },
        body: JSON.stringify({ operation: "restore", expected: state.version }),
      })
    ).status,
  ).toBe(403);
  const images = await (
    await fetch(base + "/api/admin/media/", { headers })
  ).json();
  const image = images.find(
    (item: { deletionPending?: boolean }) => !item.deletionPending,
  );
  expect(image).toBeTruthy();
  async function act(
    operation: string,
    expected: number,
    content?: unknown,
    id?: string,
  ) {
    const response = await fetch(base + "/api/admin/concerts/", {
      method: "POST",
      headers,
      body: JSON.stringify({ operation, expected, content, id }),
    });
    expect(response.status).toBe(200);
    return (await response.json()).state;
  }
  let imageState = await act("create", 0, { title: "Bildkonsert" });
  const id = imageState.id;
  expect(imageState.hidden).toBe(true);
  imageState = await act(
    "save",
    imageState.version,
    {
      ...imageState.working,
      description: "Kort",
      longDescription: "Lång",
      venue: "Aulan",
      address: "Göteborg",
      performances: [{ date: "2099-01-01T19:00:00+01:00" }],
      prices: [{ label: "Alla", price: "Gratis" }],
      performingChoirs: ["mk"],
      image: `/media/${image.id}/`,
      featureFocal: { x: 25, y: 80 },
      imageCredit: "forged",
      featureAlt: "forged",
    },
    id,
  );
  expect(imageState.working.imageCredit).toBe(image.credit);
  expect(imageState.working.featureAlt).toBe(image.alt);
  expect(imageState.working.featureFocal).toEqual({ x: 25, y: 80 });
  expect(imageState.working.performingChoirs).toEqual(["mk"]);
  imageState = await act("publish", imageState.version, undefined, id);
  expect(imageState.hidden).toBe(true);
  expect(await act("refresh", imageState.version - 1, undefined, id)).toEqual(
    imageState,
  );
  imageState = await act("show", imageState.version, undefined, id);
  expect(imageState.hidden).toBe(false);
  // Public Concert pages come from Bookie, never from the concert admin.
  expect(
    (await fetch(base + `/konserter/${imageState.working.slug}/`)).status,
  ).toBe(404);
  await act("hide", imageState.version, undefined, id);
});

test("a second concert draft remains private when the existing concert is published", async () => {
  const { createDatabase } = await import("../../src/db/client");
  const { publicationStore } = await import("../../src/lib/publication/store");
  const { concertContract, concertId } =
    await import("../../src/features/concerts/contract");
  const { originalConcert } = await import("../../src/features/concerts/seed");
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
