import { expect, test } from "bun:test";

import { imageAddress } from "../../src/features/media/contract";
import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
import { contentActions } from "../support/content-actions";
import { libraryImage } from "../support/library-image";
import { signInOwner } from "./owner-session";

const base = process.env.APP_ORIGIN!;

function text(words: string) {
  return { type: "paragraph", content: [{ type: "text", text: words }] };
}

async function html(path: string) {
  const response = await fetch(base + path);
  return { status: response.status, body: await response.text() };
}

test("an Announcement stays private until published, then lives at its own address and on the front page", async () => {
  const cookie = await signInOwner();
  const owner = contentActions({ base, cookie });
  const create = (title: string, slug: string) =>
    owner.createAnnouncement({ title, slug });

  const denied = await contentActions({ base }).createAnnouncement({
    title: "Utan inloggning",
    slug: "utan-inloggning",
  });
  expect(denied.status).toBe(307);
  expect((await create("Konserter", "konserter")).status).toBe(422);
  const slug = `jubileum-${Date.now()}`;
  const created = await create("Jubileumsfest", slug);
  expect(created.status).toBe(200);
  const { id } = await created.json();
  expect((await create("Samma adress", slug)).status).toBe(422);

  const read = async () => (await owner.read(`announcements/${id}`)).json();
  const act = (operation: string, expected: number, content?: unknown) =>
    owner.write(`announcements/${id}`, { operation, expected, content });

  let state = await read();
  expect((await act("publish", state.version)).status).toBe(422);
  expect((await html(`/${slug}/`)).status).toBe(404);

  const photo = imageAddress(
    await libraryImage("Sångare på jubileet", "Jubileumsfotograf"),
  );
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

  const removed = await owner.deleteAnnouncement(id, (await read()).version);
  expect(removed.status).toBe(200);
  expect((await html(`/${slug}/`)).status).toBe(404);
  expect((await owner.read(`announcements/${id}`)).status).toBe(404);
  expect((await fetch(base + photo)).status).toBe(404);
});
