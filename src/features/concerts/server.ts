import "server-only";

import { cacheLife, cacheTag, revalidateTag } from "next/cache";

import { serverDatabase } from "@/db/server";
import { describeError, log } from "@/lib/log";

import { bookieOrigin, parseBookieFeed, type Concert } from "./feed";
import { concertCollections } from "./presentation";
import { readFeedSnapshot, saveFeedSnapshot } from "./snapshot";

/** Invalidated by Bookie's revalidation call. */
const bookieConcertsTag = "bookie-concerts";

async function fetchBookieConcerts(origin: string) {
  const response = await fetch(new URL("/api/website/concerts", origin), {
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Bookie answered ${response.status}.`);

  const concerts = parseBookieFeed(await response.json());
  try {
    await saveFeedSnapshot(serverDatabase(), origin, concerts);
  } catch (error) {
    log.error("concerts.snapshot_not_saved", describeError(error));
  }
  return concerts;
}

/** The last-known-good Concerts, at any age: old Concerts beat an empty site. */
async function previousConcerts(origin: string): Promise<Concert[]> {
  try {
    const snapshot = await readFeedSnapshot(serverDatabase(), origin);
    log.warn("concerts.serving_snapshot", {
      syncedAt: snapshot?.syncedAt ?? null,
    });
    return snapshot?.concerts ?? [];
  } catch (error) {
    log.error("concerts.snapshot_not_read", describeError(error));
    return [];
  }
}

async function readBookieFeed() {
  "use cache";
  cacheTag(bookieConcertsTag);

  const origin = bookieOrigin(process.env.BOOKIE_URL);
  if (!origin) {
    // A settings mistake, not an outage: a snapshot would hide it.
    log.error("concerts.bookie_not_configured");
    cacheLife("hours");
    return { concerts: [], ...concertCollections([]) };
  }

  let concerts: Concert[];
  try {
    concerts = await fetchBookieConcerts(origin);
    cacheLife({ stale: 300, revalidate: 3600, expire: 365 * 24 * 3600 });
  } catch (error) {
    log.error("concerts.bookie_unavailable", describeError(error));
    concerts = await previousConcerts(origin);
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
