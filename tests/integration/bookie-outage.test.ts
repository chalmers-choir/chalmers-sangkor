import { afterAll, expect, test } from "bun:test";

import {
  hubToken,
  page,
  restoreFeed,
  revalidate,
} from "../support/bookie-site";

// scripts/test-server.ts takes Bookie down and restarts the server before this
// file runs: a cold instance that has never read the feed in this process.

afterAll(restoreFeed, 90_000);

test("a cold instance keeps the last Concerts while Bookie is down, even after a revalidation call", async () => {
  expect(await revalidate(await hubToken())).toBe(204);

  for (let visit = 0; visit < 3; visit++) {
    const ticketed = await page("/konserter/julkonsert-2026/");
    expect(ticketed.status).toBe(200);
    expect(ticketed.html).toContain("Julkonsert med Chalmers Sångkör");
    expect((await page("/konserter/")).html).toContain(
      "Vårkonsert i Domkyrkan",
    );
    expect((await page("/")).html).toContain("Julkonsert med Chalmers Sångkör");
    expect((await page("/sitemap.xml")).html).toContain(
      "/konserter/julkonsert-2026/",
    );
    // Let the failed background render finish before the next visit.
    await Bun.sleep(1000);
  }
});
