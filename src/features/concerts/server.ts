import "server-only";

import { readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";

import { parseBookieFeed, type Concert } from "./feed";
import { concertCollections } from "./presentation";

/** Invalidated by Bookie's revalidation call. */
const bookieConcertsTag = "bookie-concerts";

// Rendered pages no longer persist across restarts. Keep the last validated
// feed in this container only, and never reuse it for a different Bookie.
const snapshot = join(
  process.cwd(),
  process.env.NEXT_DIST_DIR ?? ".next",
  "bookie.json",
);

async function previousConcerts(): Promise<Concert[]> {
  try {
    const saved = JSON.parse(await readFile(snapshot, "utf8"));
    if (saved.origin === process.env.BOOKIE_URL)
      return parseBookieFeed(saved.concerts);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT")
      console.error("Could not read cached Concerts.", error);
  }
  return [];
}

async function fetchBookieConcerts() {
  const bookieUrl = process.env.BOOKIE_URL;
  if (!bookieUrl) return [];

  const response = await fetch(new URL("/api/website/concerts", bookieUrl), {
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Bookie answered ${response.status}.`);

  const concerts = parseBookieFeed(await response.json());
  const temp = snapshot + "." + crypto.randomUUID();
  try {
    await writeFile(temp, JSON.stringify({ origin: bookieUrl, concerts }));
    await rename(temp, snapshot);
  } catch (error) {
    console.error("Could not save cached Concerts.", error);
  }
  return concerts;
}

async function readBookieFeed() {
  "use cache";
  cacheTag(bookieConcertsTag);

  let concerts: Concert[];
  try {
    concerts = await fetchBookieConcerts();
    cacheLife({ stale: 300, revalidate: 3600, expire: 365 * 24 * 3600 });
  } catch (error) {
    console.error("Could not read Concerts from Bookie.", error);
    concerts = await previousConcerts();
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
