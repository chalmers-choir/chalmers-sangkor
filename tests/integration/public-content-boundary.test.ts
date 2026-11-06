import { expect, test } from "bun:test";
import { publicPaths } from "../../src/content/site";
import { requireDisposableDatabase } from "./disposable";

requireDisposableDatabase();
const base = process.env.BETTER_AUTH_URL!;

// test:server starts a separate process with no auth URL or secret for this test.
test("published pages and private-store public images work without authentication configuration", async () => {
  const images = new Set<string>();
  for (const path of [...publicPaths, "/sitemap.xml"]) {
    const response = await fetch(base + path);
    expect(response.status, path).toBe(200);
    const content = await response.text();
    expect(content, path).not.toContain(
      "The server could not finish this Suspense boundary",
    );
    for (const match of content.matchAll(/\/media\/[a-f0-9-]{36}\//g))
      images.add(match[0]);
  }
  expect(images.size).toBeGreaterThan(0);
  for (const path of images) {
    const response = await fetch(base + path);
    expect(response.status, path).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^image\//);
    expect(response.headers.get("cache-control")).toContain("public");
    expect((await response.arrayBuffer()).byteLength).toBeGreaterThan(0);
  }
});
