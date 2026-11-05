import { expect, test } from "bun:test";
import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
const base = process.env.BETTER_AUTH_URL!;
test("subchoirs keep drafts private and publish and restore independently", async () => {
  expect((await fetch(base + "/api/admin/choirs/kk/")).status).toBe(401);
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
        day: "Måndagar",
      })
    ).status,
  ).toBe(200);
  const saved = await read("kk");
  const seed = Bun.spawn(
    ["bun", "--preload", "./tests/media/blob-preload.cjs", "scripts/seed.ts"],
    { env: process.env, stdout: "ignore", stderr: "inherit" },
  );
  expect(await seed.exited).toBe(0);
  expect(await read("kk")).toEqual(saved);
  expect(await (await fetch(base + "/sok-till-koren/")).text()).not.toContain(
    "Måndagar",
  );
  expect((await act("kk", "publish", (await read("kk")).version)).status).toBe(
    200,
  );
  for (const path of [
    "/",
    "/om-oss/",
    "/om-oss/kammarkorens-historia/",
    "/sok-till-koren/",
  ]) {
    const html = await (await fetch(base + path)).text();
    expect(html).not.toContain("Privat manskörstext");
    if (path.includes("sok-till")) expect(html).toContain("Måndagar");
    else expect(html).toContain("Ny kammarkörstext");
  }
  expect((await act("kk", "restore", (await read("kk")).version)).status).toBe(
    200,
  );
  expect((await read("kk")).current.description).toBe(kk.current.description);
  const restored = await read("kk");
  const selected = {
    ...restored.working,
    image: "/media/796c8ea8-9d3d-4e69-8c91-81e01525e001/",
    alt: "forged",
    credit: "forged",
  };
  expect((await act("kk", "save", restored.version, selected)).status).toBe(
    200,
  );
  const withPhoto = await read("kk");
  expect(withPhoto.working.alt).toBe(
    "Chalmers Sångkör på scen under sin julkonsert.",
  );
  expect(withPhoto.working.credit).toBe("CFFC, Hannah Oliv");
  expect((await act("kk", "publish", withPhoto.version)).status).toBe(200);
  expect((await fetch(base + withPhoto.working.image)).status).toBe(200);
  expect((await act("kk", "restore", (await read("kk")).version)).status).toBe(
    200,
  );
  expect((await read("kk")).current.image).toBe(kk.current.image);
  expect((await fetch(base + kk.current.image)).status).toBe(200);
});
