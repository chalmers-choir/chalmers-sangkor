import { expect } from "bun:test";

// Requests against the production server and the stand-in Bookie and CSK Hub
// that scripts/test-server.ts starts (tests/support/bookie-stub.ts).
export const base = process.env.SITE_URL!;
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

/** Calls the endpoint the way Bookie does: no trailing slash, no body. */
export async function revalidate(token?: string) {
  const response = await fetch(`${base}/api/revalidate/concerts`, {
    method: "POST",
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  return response.status;
}
