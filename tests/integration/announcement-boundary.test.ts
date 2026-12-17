import { expect, test } from "bun:test";
import { readFile } from "node:fs/promises";

import { createDatabase } from "../../src/db/client";
import { imageAddress } from "../../src/features/media/contract";
import { privateStorage } from "../../src/features/media/storage";
import { mediaStore } from "../../src/features/media/store";
import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
import { signInOwner } from "./owner-session";

const base = process.env.SITE_URL!;

async function libraryImage(alt: string, credit: string) {
  const connection = createDatabase(process.env.DATABASE_URL!);
  try {
    const library = mediaStore(connection.db, privateStorage);
    const bytes = await readFile("scripts/media-import/christmas-concert.webp");
    const prepared = await library.prepare({
      alt,
      credit,
      contentType: "image/webp",
      size: bytes.length,
    });
    await privateStorage.put(prepared.pathname, bytes, "image/webp");
    await library.complete(prepared.id, prepared.pathname);
    return imageAddress(prepared.id);
  } finally {
    await connection.close();
  }
}

function text(words: string) {
  return { type: "paragraph", content: [{ type: "text", text: words }] };
}

async function html(path: string) {
  const response = await fetch(base + path);
  return { status: response.status, body: await response.text() };
}

test("an Announcement stays private until published, then lives at its own address and on the front page", async () => {
  expect((await fetch(`${base}/api/admin/announcements/`)).status).toBe(401);

  const cookie = await signInOwner();
  const headers = {
    "Content-Type": "application/json",
    Origin: base,
    Cookie: cookie,
  };
  const create = (title: string, slug: string) =>
    fetch(`${base}/api/admin/announcements/`, {
      method: "POST",
      headers,
      body: JSON.stringify({ title, slug }),
    });

  expect((await create("Konserter", "konserter")).status).toBe(422);
  const slug = `jubileum-${Date.now()}`;
  const created = await create("Jubileumsfest", slug);
  expect(created.status).toBe(200);
  const { id } = await created.json();
  expect((await create("Samma adress", slug)).status).toBe(422);

  const path = `${base}/api/admin/announcements/${id}/`;
  const read = async () => (await fetch(path, { headers })).json();
  const act = (operation: string, expected: number, content?: unknown) =>
    fetch(path, {
      method: "POST",
      headers,
      body: JSON.stringify({ operation, expected, content }),
    });

  let state = await read();
  expect((await act("publish", state.version)).status).toBe(422);
  expect((await html(`/${slug}/`)).status).toBe(404);

  const photo = await libraryImage("Sångare på jubileet", "Jubileumsfotograf");
  const body = {
    type: "doc",
    content: [
      text("Välkommen till jubileumsfesten."),
      {
        type: "image",
        attrs: { src: photo, alt: "", credit: "forged", layout: "right" },
      },
    ],
  };
  const saved = await act("save", state.version, { ...state.working, body });
  expect(saved.status).toBe(200);
  state = (await saved.json()).state;
  expect(state.working.body.content[1].attrs).toMatchObject({
    alt: "Sångare på jubileet",
    credit: "Jubileumsfotograf",
    layout: "right",
  });
  expect((await fetch(base + photo)).status).toBe(404);

  expect((await act("publish", state.version)).status).toBe(200);
  const page = await html(`/${slug}/`);
  expect(page.status).toBe(200);
  expect(page.body).toContain("Välkommen till jubileumsfesten.");
  expect(page.body).toContain("Foto: Jubileumsfotograf");
  expect((await html("/")).body).toContain(`href="/${slug}/"`);
  expect((await fetch(base + photo)).status).toBe(200);

  expect((await act("hide", (await read()).version)).status).toBe(200);
  expect((await html(`/${slug}/`)).status).toBe(404);
  expect((await html("/")).body).not.toContain(`href="/${slug}/"`);
  expect((await act("show", (await read()).version)).status).toBe(200);
  expect((await html(`/${slug}/`)).status).toBe(200);

  state = await read();
  const ended = { ...state.working, frontPageUntil: "2000-01-01" };
  state = (await (await act("save", state.version, ended)).json()).state;
  expect((await act("publish", state.version)).status).toBe(200);
  expect((await html("/")).body).not.toContain(`href="/${slug}/"`);
  expect((await html(`/${slug}/`)).status).toBe(200);

  const removed = await fetch(path, {
    method: "DELETE",
    headers,
    body: JSON.stringify({ expected: (await read()).version }),
  });
  expect(removed.status).toBe(200);
  expect((await html(`/${slug}/`)).status).toBe(404);
  expect((await fetch(path, { headers })).status).toBe(404);
  expect((await fetch(base + photo)).status).toBe(404);
});
