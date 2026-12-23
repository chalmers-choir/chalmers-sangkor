import { expect, test } from "bun:test";
import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
import { signInOwner } from "./owner-session";

const base = process.env.APP_ORIGIN!;

// Concerts are edited in Bookie. The website has no concert admin.
test("the website owner finds no concert editor or concert admin API", async () => {
  const cookie = await signInOwner();
  for (const path of [
    "/admin/concerts/",
    "/admin/concerts/preview/",
    "/api/admin/concerts/",
  ]) {
    const response = await fetch(base + path, {
      headers: { Cookie: cookie },
      redirect: "manual",
    });
    expect(response.status, path).toBe(404);
  }
  const create = await fetch(base + "/api/admin/concerts/", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: base,
      Cookie: cookie,
    },
    body: JSON.stringify({ operation: "create", expected: 0 }),
  });
  expect(create.status).toBe(404);
});
