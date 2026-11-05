import { expect, test } from "bun:test";
import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
const base = process.env.BETTER_AUTH_URL!;
test("front page composes, previews privately, publishes as one unit without leaking shared drafts", async () => {
  expect((await fetch(base + "/api/admin/front-page/")).status).toBe(401);
  for (const operation of ["save", "publish", "restore", "refresh"]) {
    expect(
      (
        await fetch(base + "/api/admin/front-page/", {
          method: "POST",
          headers: { "Content-Type": "application/json", Origin: base },
          body: JSON.stringify({ operation, expected: 1 }),
        })
      ).status,
    ).toBe(401);
  }
  const denied = await fetch(base + "/admin/front-page/preview/", {
    redirect: "manual",
  });
  expect(denied.status).toBe(307);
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
    (await fetch(base + "/api/admin/front-page/", { headers })).json();
  const act = (operation: string, expected: number, content?: unknown) =>
    fetch(base + "/api/admin/front-page/", {
      method: "POST",
      headers,
      body: JSON.stringify({ operation, expected, content }),
    });
  const initial = await read();
  expect(
    (
      await fetch(base + "/api/admin/front-page/", {
        method: "POST",
        headers: { ...headers, Origin: "https://other.example" },
        body: JSON.stringify({
          operation: "publish",
          expected: initial.version,
        }),
      })
    ).status,
  ).toBe(403);
  const draft = {
    ...initial.working,
    title: "Ett privat\nnytt möte.",
    sections: ["booking", "choirs", "concerts", "recruitment"].map((id) => ({
      id,
      visible: id !== "recruitment",
    })),
  };
  expect((await act("save", initial.version, draft)).status).toBe(200);
  expect((await act("save", initial.version, draft)).status).toBe(409);
  const publicBefore = await (await fetch(base + "/")).text();
  expect(publicBefore).not.toContain("Ett privat");
  const choir = await (
    await fetch(base + "/api/admin/choirs/kk/", { headers })
  ).json();
  expect(
    (
      await fetch(base + "/api/admin/choirs/kk/", {
        method: "POST",
        headers,
        body: JSON.stringify({
          operation: "save",
          expected: choir.version,
          content: {
            ...choir.working,
            description: "En hemlig körbeskrivning",
          },
        }),
      })
    ).status,
  ).toBe(200);
  const previewResponse = await fetch(base + "/admin/front-page/preview/", {
    headers,
  });
  expect(previewResponse.headers.get("cache-control")).toContain("no-store");
  const preview = await previewResponse.text();
  expect(preview).toContain("Ett privat");
  expect(preview).not.toContain("En hemlig körbeskrivning");
  expect(preview).not.toContain("join-banner-copy");
  expect(preview.indexOf("booking-strip")).toBeLessThan(
    preview.indexOf("choir-section"),
  );
  expect(preview.indexOf('class="hero"')).toBeLessThan(
    preview.indexOf("booking-strip"),
  );
  const saved = await read();
  const seed = Bun.spawn(
    ["bun", "--preload", "./tests/media/blob-preload.cjs", "scripts/seed.ts"],
    { env: process.env, stdout: "ignore", stderr: "inherit" },
  );
  expect(await seed.exited).toBe(0);
  expect(await read()).toEqual(saved);
  expect((await act("publish", saved.version)).status).toBe(200);
  expect(await (await fetch(base + "/")).text()).toContain("Ett privat");
  const published = await read();
  expect((await act("restore", published.version)).status).toBe(422);
  const restored = await read();
  expect(restored.current).toEqual(draft);
  expect(restored.working).toEqual(draft);
  await act("save", restored.version, initial.current);
  await act("publish", (await read()).version);
  // Leave the shared choir draft exactly as found for other workflows.
  const changedChoir = await (
    await fetch(base + "/api/admin/choirs/kk/", { headers })
  ).json();
  await fetch(base + "/api/admin/choirs/kk/", {
    method: "POST",
    headers,
    body: JSON.stringify({
      operation: "save",
      expected: changedChoir.version,
      content: choir.working,
    }),
  });
});

test("hero image selection snapshots library attribution and protects retained versions", async () => {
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
    (await fetch(base + "/api/admin/front-page/", { headers })).json();
  const act = (operation: string, expected: number, content?: unknown) =>
    fetch(base + "/api/admin/front-page/", {
      method: "POST",
      headers,
      body: JSON.stringify({ operation, expected, content }),
    });
  const initial = await read();
  expect(
    (
      await act("save", initial.version, {
        ...initial.working,
        image: "/images/choir-outdoors.webp",
      })
    ).status,
  ).toBe(422);
  const images = await (
    await fetch(base + "/api/admin/media/", { headers })
  ).json();
  const chosen = images.find(
    (image: { id: string }) => `/media/${image.id}/` !== initial.working.image,
  );
  expect(
    (
      await act("save", initial.version, {
        ...initial.working,
        image: `/media/${chosen.id}/`,
        alt: "forged",
        credit: "forged",
      })
    ).status,
  ).toBe(200);
  const selected = await read();
  expect(selected.working.alt).toBe(chosen.alt);
  expect(selected.working.credit).toBe(chosen.credit);
  const metadata = (input: unknown) =>
    fetch(base + "/api/admin/media/", {
      method: "POST",
      headers,
      body: JSON.stringify(input),
    });
  expect(
    (
      await metadata({
        operation: "metadata",
        id: chosen.id,
        expected: chosen.revision,
        alt: "En senare biblioteksbeskrivning",
        credit: "Senare fotograf",
      })
    ).status,
  ).toBe(200);
  const libraryNow = await (
    await fetch(base + "/api/admin/media/", { headers })
  ).json();
  const editedImage = libraryNow.find(
    (image: { id: string }) => image.id === chosen.id,
  );
  try {
    expect(
      (
        await act("save", selected.version, {
          ...selected.working,
          alt: "forged again",
          credit: "forged again",
        })
      ).status,
    ).toBe(200);
    const saved = await read();
    expect(saved.working.alt).toBe(chosen.alt);
    expect(saved.working.credit).toBe(chosen.credit);
    expect(
      (await metadata({ operation: "remove", id: chosen.id })).status,
    ).toBe(409);
    expect((await act("publish", saved.version)).status).toBe(200);
    expect((await fetch(base + `/media/${chosen.id}/`)).status).toBe(200);
    const published = await read();
    expect((await act("restore", published.version)).status).toBe(422);
    expect((await read()).current).toEqual(published.current);
  } finally {
    expect(
      (
        await metadata({
          operation: "metadata",
          id: chosen.id,
          expected: editedImage.revision,
          alt: chosen.alt,
          credit: chosen.credit,
        })
      ).status,
    ).toBe(200);
    const state = await read();
    await act("save", state.version, initial.current);
    await act("publish", (await read()).version);
    await act("save", (await read()).version, initial.working);
  }
});
