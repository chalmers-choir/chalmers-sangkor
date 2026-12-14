import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { parseBookieFeed, type Concert } from "./feed";
import { concertCollections } from "./presentation";

/** Invalidated by Bookie's revalidation call. */
export const bookieConcertsTag = "bookie-concerts";

// The last good feed, served while Bookie is unreachable or misbehaving.
let lastKnownConcerts: Concert[] = [];

async function fetchBookieConcerts() {
  const bookieUrl = process.env.BOOKIE_URL;
  if (!bookieUrl) throw new Error("BOOKIE_URL is not configured.");

  const response = await fetch(new URL("/api/website/concerts", bookieUrl), {
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Bookie answered ${response.status}.`);

  return parseBookieFeed(await response.json());
}

/** Bookie's Concerts. `fresh` is false when this is the last known copy. */
async function readBookieFeed() {
  "use cache";
  cacheTag(bookieConcertsTag);

  try {
    lastKnownConcerts = await fetchBookieConcerts();
    cacheLife("hours");
    return { concerts: lastKnownConcerts, fresh: true };
  } catch (error) {
    console.error("Could not read Concerts from Bookie.", error);
    // Try again soon, but keep the page prerenderable.
    cacheLife("minutes");
    return { concerts: lastKnownConcerts, fresh: false };
  }
}

function feedLifetime(fresh: boolean) {
  if (fresh) cacheLife("hours");
  else cacheLife("minutes");
}

export async function readPublishedConcerts() {
  "use cache";
  cacheTag(bookieConcertsTag);
  const { concerts, fresh } = await readBookieFeed();
  feedLifetime(fresh);
  return concerts;
}

export async function readPublishedConcert(slug: string) {
  "use cache";
  cacheTag(bookieConcertsTag);
  const { concerts, fresh } = await readBookieFeed();
  feedLifetime(fresh);
  return concerts.find((concert) => concert.slug === slug) ?? null;
}

export async function readConcertCollections() {
  "use cache";
  cacheTag(bookieConcertsTag);
  const { concerts, fresh } = await readBookieFeed();
  feedLifetime(fresh);
  return concertCollections(concerts);
}
