import { expect, test } from "bun:test";
import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
const base = process.env.BETTER_AUTH_URL!;
test("concert read, every mutation and preview require owner permission", async () => {
  expect((await fetch(base + "/api/admin/concert/")).status).toBe(401);
  for (const operation of [
    "create",
    "save",
    "publish",
    "hide",
    "show",
    "restore",
    "refresh",
  ]) {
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
test("authorized concert writes reject stale versions, invalid URLs and timezone-less shows; invalid images are rejected", async () => {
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
  const imageAttempt = await save({
    ...state.working,
    image: "/images/missing.webp",
  });
  expect(imageAttempt.status).toBe(422);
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
    const response = await fetch(base + "/api/admin/concert/", {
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
  expect(
    (await fetch(base + `/konserter/${imageState.working.slug}/`)).status,
  ).toBe(404);
  imageState = await act("show", imageState.version, undefined, id);
  expect(imageState.hidden).toBe(false);
  expect(
    (await fetch(base + `/konserter/${imageState.working.slug}/`)).status,
  ).toBe(200);
  await act("hide", imageState.version, undefined, id);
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

test("visible published collection drives details, metadata, sitemap and all upcoming homepage entries; archive fallback excludes drafts and hidden concerts", async () => {
  const cookie = (
    await fetch(base + "/api/auth/sign-in/email/", {
      method: "POST",
      headers: { Origin: base, "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "owner@example.test",
        password: "Disposable owner password 42!",
      }),
    })
  ).headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");
  const headers = {
    Cookie: cookie,
    Origin: base,
    "Content-Type": "application/json",
  };
  const all = await (
    await fetch(base + "/api/admin/concert/?collection=1", { headers })
  ).json();
  const hidden: string[] = [];
  const created: string[] = [];
  async function state(id: string) {
    return (
      await fetch(base + `/api/admin/concert/?id=${encodeURIComponent(id)}`, {
        headers,
      })
    ).json();
  }
  async function act(operation: string, id?: string, content?: unknown) {
    const response = await fetch(base + "/api/admin/concert/", {
      method: "POST",
      headers,
      body: JSON.stringify({
        operation,
        id,
        expected: id ? (await state(id)).version : 0,
        content,
      }),
    });
    expect(response.status).toBe(200);
    return (await response.json()).state;
  }
  try {
    for (const entry of all)
      if (entry.current && !entry.hidden) {
        await act("hide", entry.id);
        hidden.push(entry.id);
      }
    const snapshots = [];
    for (const [name, date] of [
      ["Senare konsert", "2099-06-01T19:00:00+02:00"],
      ["Nästa konsert", "2098-06-01T19:00:00+02:00"],
      ["Arkivkonsert", "2020-03-29T19:00:00+02:00"],
      ["Hemligt utkast", "2098-04-01T19:00:00+02:00"],
    ]) {
      let entry = await act("create", undefined, { title: name });
      created.push(entry.id);
      entry = await act("save", entry.id, {
        ...entry.working,
        description: `Kort text ${name}`,
        longDescription: `Lång text ${name}`,
        venue: "Konserthuset",
        address: "Göteborg",
        ticketUrl: "https://example.test/tickets",
        performances: [{ date }],
        prices: [{ label: "Alla", price: "Gratis" }],
      });
      if (name !== "Hemligt utkast") entry = await act("show", entry.id);
      snapshots.push(entry);
    }
    const [later, next, archive, draft] = snapshots;
    let home = await (await fetch(base + "/")).text();
    expect(home).toContain(next.working.title);
    expect(home).toContain(later.working.title);
    expect(home.indexOf(next.working.title)).toBeLessThan(
      home.indexOf(later.working.title),
    );
    expect(home).not.toContain(archive.working.title);
    expect(home).not.toContain(draft.working.title);
    const detail = await (
      await fetch(base + `/konserter/${next.working.slug}/`)
    ).text();
    expect(detail).toContain("application/ld+json");
    expect(detail).toContain("2098-06-01T19:00:00+02:00");
    expect(detail).toContain(`/konserter/${next.working.slug}/`);
    expect(
      (await fetch(base + `/konserter/${draft.working.slug}/`)).status,
    ).toBe(404);
    await act("save", next.id, {
      ...next.working,
      title: "Opublicerad hemlig ändring",
    });
    await act("hide", next.id);
    home = await (await fetch(base + "/")).text();
    expect(home).not.toContain(next.working.title);
    expect(home).toContain(later.working.title);
    expect(home).not.toContain("Opublicerad hemlig ändring");
    expect(
      (await fetch(base + `/konserter/${next.working.slug}/`)).status,
    ).toBe(404);
    const sitemap = await (await fetch(base + "/sitemap.xml")).text();
    expect(sitemap).not.toContain(next.working.slug);
    expect(sitemap).not.toContain(draft.working.slug);
    expect(sitemap).toContain(archive.working.slug);
    await act("show", next.id);
    home = await (await fetch(base + "/")).text();
    expect(home).toContain(next.working.title);
    expect(home).not.toContain("Opublicerad hemlig ändring");
    await act("hide", next.id);
    const hiddenVersion = (await state(next.id)).version;
    const replacement = await fetch(base + "/api/admin/concert/", {
      method: "POST",
      headers,
      body: JSON.stringify({
        operation: "publish",
        id: next.id,
        expected: hiddenVersion,
      }),
    });
    expect(replacement.status).toBe(200);
    const replacementResult = await replacement.json();
    expect(replacementResult.state.hidden).toBe(true);
    expect(replacementResult.message).toContain("fortfarande dold");
    expect(
      (await fetch(base + `/konserter/${next.working.slug}/`)).status,
    ).toBe(404);
    await act("show", next.id);
    expect(
      await (await fetch(base + `/konserter/${next.working.slug}/`)).text(),
    ).toContain("Opublicerad hemlig ändring");
    await act("hide", next.id);
    await act("hide", later.id);
    home = await (await fetch(base + "/")).text();
    expect(home).toContain("Se tidigare konserter i arkivet");
    expect(home).not.toContain(archive.working.title);
    const listing = await (await fetch(base + "/konserter/")).text();
    expect(listing).toContain("Tidigare konserter");
    expect(listing).toContain(archive.working.title);
    expect(listing).not.toContain(next.working.title);
    expect(listing).not.toContain(draft.working.title);
  } finally {
    for (const id of created) {
      const entry = await state(id);
      if (entry.current && !entry.hidden) await act("hide", id);
    }
    for (const id of hidden) await act("show", id);
  }
});
