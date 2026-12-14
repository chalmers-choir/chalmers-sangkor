import { expect, test } from "bun:test";
import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
import { signInOwner } from "./owner-session";

const base = process.env.SITE_URL!;
test("subchoirs keep drafts private and publish independently", async () => {
  expect((await fetch(base + "/api/admin/choirs/kk/")).status).toBe(401);
  const cookie = await signInOwner();
  const headers = {
    "Content-Type": "application/json",
    Origin: base,
    Cookie: cookie,
  };
  const read = async (id: string) =>
    (await fetch(`${base}/api/admin/choirs/${id}/`, { headers })).json();
  const act = async (
    id: string,
    operation: string,
    expected: number,
    content?: unknown,
  ) =>
    fetch(`${base}/api/admin/choirs/${id}/`, {
      method: "POST",
      headers,
      body: JSON.stringify({ operation, expected, content }),
    });
  const kk = await read("kk"),
    mk = await read("mk");
  const rehearsalDay = `Provrepetition ${Date.now()}`;
  expect(
    (
      await act("kk", "save", kk.version, {
        ...kk.working,
        image: "/images/invalid.webp",
      })
    ).status,
  ).toBe(422);
  expect(
    (
      await act("mk", "save", mk.version, {
        ...mk.working,
        description: "Privat manskörstext",
      })
    ).status,
  ).toBe(200);
  expect(
    (
      await act("kk", "save", kk.version, {
        ...kk.working,
        description: "Ny kammarkörstext",
        longDescription: "Ny kammarkörstext",
        day: rehearsalDay,
      })
    ).status,
  ).toBe(200);
  const saved = await read("kk");
  const seed = Bun.spawn(
    ["bun", "--preload", "./tests/support/blob-preload.cjs", "scripts/seed.ts"],
    { env: process.env, stdout: "ignore", stderr: "inherit" },
  );
  expect(await seed.exited).toBe(0);
  expect(await read("kk")).toEqual(saved);
  expect(await (await fetch(base + "/sok-till-koren/")).text()).not.toContain(
    rehearsalDay,
  );
  expect((await act("kk", "publish", (await read("kk")).version)).status).toBe(
    200,
  );
  for (const path of [
    "/",
    "/om-oss/",
    "/om-oss/kammarkoren/",
    "/sok-till-koren/",
  ]) {
    const html = await (await fetch(base + path)).text();
    expect(html).not.toContain("Privat manskörstext");
    if (path.includes("sok-till")) expect(html).toContain(rehearsalDay);
    else expect(html).toContain("Ny kammarkörstext");
  }
  expect((await act("kk", "restore", (await read("kk")).version)).status).toBe(
    422,
  );
  expect((await read("kk")).current.description).toBe("Ny kammarkörstext");
  const restored = await read("kk");
  const selected = {
    ...restored.working,
    image: "/media/42c8ea8a-9d3d-4e69-8c91-81e01525e001/",
    alt: "forged",
    credit: "forged",
  };
  expect((await act("kk", "save", restored.version, selected)).status).toBe(
    200,
  );
  const withPhoto = await read("kk");
  expect(withPhoto.working.alt).toBe(
    "Chalmers Sångkör sjunger tillsammans under Valborg i Göteborg.",
  );
  expect(withPhoto.working.credit).toBe("Eric Ljungberg / CFFC");
  expect((await act("kk", "publish", withPhoto.version)).status).toBe(200);
  expect((await fetch(base + withPhoto.working.image)).status).toBe(200);
  expect((await act("kk", "restore", (await read("kk")).version)).status).toBe(
    422,
  );
  expect((await read("kk")).current.image).toBe(withPhoto.working.image);
  expect((await fetch(base + kk.current.image)).status).toBe(404);
});
