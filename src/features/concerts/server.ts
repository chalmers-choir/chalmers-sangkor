import "server-only";

import { cacheLife, cacheTag, revalidateTag } from "next/cache";

import { parseBookieFeed, type Concert } from "./feed";
import { concertCollections } from "./presentation";

/** Invalidated by Bookie's revalidation call. */
const bookieConcertsTag = "bookie-concerts";

async function fetchBookieConcerts() {
  const bookieUrl = process.env.BOOKIE_URL;
  if (!bookieUrl) throw new Error("BOOKIE_URL is not configured.");

  const response = await fetch(new URL("/api/website/concerts", bookieUrl), {
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Bookie answered ${response.status}.`);

  return parseBookieFeed(await response.json());
}

/**
 * Bookie's Concerts with today's split into upcoming and archive.
 *
 * A failure throws, so it is never cached: Next.js keeps serving the last
 * pages it rendered and tries again on the next visit. Only a build, which has
 * no earlier pages to fall back on, renders no Concerts and retries soon.
 */
async function readBookieFeed() {
  "use cache";
  cacheTag(bookieConcertsTag);

  let concerts: Concert[];
  try {
    concerts = await fetchBookieConcerts();
    // Refresh hourly so Concerts move to the archive, and never let a page
    // expire: past `expire` a visit waits for Bookie instead of the old page.
    cacheLife({ stale: 300, revalidate: 3600, expire: 365 * 24 * 3600 });
  } catch (error) {
    console.error("Could not read Concerts from Bookie.", error);
    if (process.env.NEXT_PHASE !== "phase-production-build") throw error;
    concerts = [];
    cacheLife("minutes");
  }

  return { concerts, ...concertCollections(concerts) };
}

export async function readPublishedConcerts() {
  return (await readBookieFeed()).concerts;
}

export async function readPublishedConcert(slug: string) {
  const { concerts } = await readBookieFeed();
  return concerts.find((concert) => concert.slug === slug) ?? null;
}

export async function readConcertCollections() {
  const { upcoming, archive, featured } = await readBookieFeed();
  return { upcoming, archive, featured };
}

/**
 * Marks every page that shows Concerts as stale. The next visit gets the old
 * page while the new one renders, so a Bookie outage never empties the site.
 */
export function refreshConcerts(immediate = false) {
  revalidateTag(bookieConcertsTag, immediate ? { expire: 0 } : "max");
}
