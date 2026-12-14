import { afterAll, expect, test } from "bun:test";

import { bookieFeed, ticketedConcert } from "../support/bookie-fixtures";

// Runs against the production server and the stand-in Bookie and CSK Hub
// that scripts/test-server.ts starts (tests/support/bookie-stub.ts).
const base = process.env.SITE_URL!;
const bookie = process.env.BOOKIE_URL!;

async function page(path: string) {
  const response = await fetch(base + path);
  return { status: response.status, html: await response.text() };
}

async function setFeed(feed: unknown) {
  const response = await fetch(`${bookie}/__stub/feed`, {
    method: "PUT",
    body: JSON.stringify(feed),
  });
  expect(response.status).toBe(204);
}

async function hubToken(claims: Record<string, unknown> = {}) {
  const response = await fetch(`${bookie}/__stub/token`, {
    method: "POST",
    body: JSON.stringify(claims),
  });
  return response.text();
}

/** Calls the endpoint the way Bookie does: no trailing slash, no body. */
async function revalidate(token?: string) {
  const response = await fetch(`${base}/api/revalidate/concerts`, {
    method: "POST",
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  return response.status;
}

afterAll(async () => {
  await setFeed(bookieFeed(bookie));
  await revalidate(await hubToken());
});

test("the front page, Concert list, Concert pages and sitemap render from Bookie's feed", async () => {
  const home = await page("/");
  expect(home.html).toContain("Julkonsert med Chalmers Sångkör");
  expect(home.html).toContain("Vårkonsert i Domkyrkan");
  expect(home.html).not.toContain("Höstkonsert i arkivet");

  const list = await page("/konserter/");
  const archive = list.html.slice(
    list.html.indexOf("Tidigare konserter"),
    list.html.indexOf("Missa inte nästa konsert"),
  );
  expect(archive).toContain("Höstkonsert i arkivet");
  expect(archive).not.toContain("Julkonsert med Chalmers Sångkör");

  const ticketed = await page("/konserter/julkonsert-2026/");
  expect(ticketed.status).toBe(200);
  expect(ticketed.html).toContain(`href="${bookie}/events/julkonsert-2026"`);
  expect(ticketed.html).toContain("Köp biljetter");
  expect(ticketed.html).toContain("i dörren");
  expect(ticketed.html).toContain("CFFC, Hannah Oliv");
  expect(ticketed.html).toContain("application/ld+json");

  const free = await page("/konserter/varkonsert/");
  expect(free.status).toBe(200);
  expect(free.html).toContain("Fri entré");
  expect(free.html).not.toContain("Köp biljetter");
  expect(free.html).toContain("Göteborgs domkyrka");
  expect(free.html).not.toContain("Foto:");

  const archived = await page("/konserter/hostkonsert-arkiv/");
  expect(archived.html).toContain("event-layout-past");
  expect(archived.html).not.toContain("Köp biljetter");

  expect((await page("/konserter/okand-konsert/")).status).toBe(404);

  const sitemap = await page("/sitemap.xml");
  for (const slug of ["julkonsert-2026", "varkonsert", "hostkonsert-arkiv"]) {
    expect(sitemap.html).toContain(`/konserter/${slug}/`);
  }
});

test("only a Hub token for this site with the revalidation scope refreshes the Concerts", async () => {
  const renamed = {
    ...ticketedConcert(bookie),
    slug: "nyarskonsert",
    title: "Nyårskonsert från Bookie",
  };
  await setFeed([...bookieFeed(bookie), renamed]);
  const past = Math.floor(Date.now() / 1000) - 60;

  expect(await revalidate()).toBe(401);
  expect(await revalidate(await hubToken({ exp: past }))).toBe(401);
  expect(
    await revalidate(await hubToken({ aud: "https://other.example" })),
  ).toBe(401);
  expect(await revalidate(await hubToken({ scope: "api:other" }))).toBe(403);
  expect((await page("/konserter/")).html).not.toContain(renamed.title);

  expect(await revalidate(await hubToken())).toBe(204);

  expect((await page("/")).html).toContain(renamed.title);
  expect((await page("/konserter/")).html).toContain(renamed.title);
  expect((await page("/konserter/nyarskonsert/")).status).toBe(200);
  expect((await page("/sitemap.xml")).html).toContain(
    "/konserter/nyarskonsert/",
  );
});

test("when Bookie is down the last known Concerts stay on the site", async () => {
  await setFeed({ down: true });
  expect(await revalidate(await hubToken())).toBe(204);

  const ticketed = await page("/konserter/julkonsert-2026/");
  expect(ticketed.status).toBe(200);
  expect(ticketed.html).toContain("Julkonsert med Chalmers Sångkör");
  expect((await page("/konserter/")).html).toContain("Vårkonsert i Domkyrkan");

  await setFeed([{ ...ticketedConcert(bookie), slug: "Not A Slug" }]);
  expect(await revalidate(await hubToken())).toBe(204);
  expect((await page("/")).html).toContain("Julkonsert med Chalmers Sångkör");
});
