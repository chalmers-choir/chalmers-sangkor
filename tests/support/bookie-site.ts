import { expect } from "bun:test";

import { bookieFeed } from "./bookie-fixtures";

// Requests against the production server and the stand-in Bookie and CSK Hub
// that scripts/test-server.ts starts (tests/support/bookie-stub.ts).
export const base = process.env.APP_ORIGIN!;
export const bookie = process.env.BOOKIE_URL!;

export async function page(path: string) {
  const response = await fetch(base + path);
  return { status: response.status, html: await response.text() };
}

/**
 * The page once it contains `text`. A revalidation serves the old page while
 * the new one renders, so a change shows on a later visit.
 */
export async function pageShowing(path: string, text: string) {
  let result = await page(path);
  for (let visit = 0; visit < 40 && !result.html.includes(text); visit++) {
    await Bun.sleep(250);
    result = await page(path);
  }
  return result;
}

export async function setFeed(feed: unknown) {
  const response = await fetch(`${bookie}/__stub/feed`, {
    method: "PUT",
    body: JSON.stringify(feed),
  });
  expect(response.status).toBe(204);
}

export async function hubToken(claims: Record<string, unknown> = {}) {
  const response = await fetch(`${bookie}/__stub/token`, {
    method: "POST",
    body: JSON.stringify(claims),
  });
  return response.text();
}

/** Exercise the old redirect-following caller and the canonical no-redirect service client. */
export async function revalidate(token?: string, canonical = false) {
  const requestId = crypto.randomUUID();
  const response = await fetch(
    `${base}/api/revalidate/concerts${canonical ? "/" : ""}`,
    {
      method: "POST",
      redirect: canonical ? "error" : "follow",
      headers: {
        "X-Request-ID": requestId,
        ...(token && { authorization: `Bearer ${token}` }),
      },
    },
  );
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("x-request-id")).toBe(requestId);
  return response.status;
}

/**
 * Puts back the standard feed and waits until the pages that list Concerts
 * link only to its Concerts, so later checks see the restored site. A render
 * that failed while Bookie was down keeps the old page for up to 30 seconds
 * before Next.js tries again, so this can take that long.
 */
export async function restoreFeed() {
  const feed = bookieFeed(bookie);
  const slugs = new Set(feed.map((concert) => concert.slug));
  await setFeed(feed);
  expect(await revalidate(await hubToken())).toBe(204);

  const deadline = Date.now() + 60_000;
  for (const path of ["/", "/konserter/", "/sitemap.xml"]) {
    for (;;) {
      const { html } = await page(path);
      const linked = [...html.matchAll(/\/konserter\/([a-z0-9-]+)\//g)];
      if (linked.every(([, slug]) => slugs.has(slug))) break;
      if (Date.now() > deadline) {
        throw new Error(`${path} still lists old Concerts.`);
      }
      await Bun.sleep(500);
    }
  }
}
