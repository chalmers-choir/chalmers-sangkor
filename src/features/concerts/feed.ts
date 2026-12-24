import { z } from "zod";

import { focalPoint } from "@/lib/publication/contract";

export const subchoirs = ["mk", "dk", "kk"] as const;
export type Subchoir = (typeof subchoirs)[number];

// Bookie runs over plain http only in local development.
const webUrl = z.url({ protocol: /^https?$/ });

const locationSchema = z.object({
  venue: z.string().min(1),
  address: z.string().min(1),
  // Older copies of the feed have no directions or poster.
  directions: z.string().nullable().default(null),
});

const performanceSchema = z.object({
  startsAt: z.iso.datetime({ offset: true }),
  timeZone: z.string(),
  location: locationSchema,
});

const priceSchema = z.object({
  name: z.string(),
  onlinePriceMinor: z.number().int().nonnegative(),
  doorPriceMinor: z.number().int().nonnegative().nullable(),
});

const imageSchema = z.object({
  url: webUrl,
  alt: z.string(),
  credit: z.string().nullable(),
  focalPoint,
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

const posterSchema = z.object({
  url: webUrl,
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

/** One Event in Bookie's website feed (csk-bookie schema `WebsiteConcert`). */
const concertSchema = z
  .object({
    slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    title: z.string(),
    summary: z.string(),
    body: z.string(),
    paymentNote: z.string().nullable(),
    image: imageSchema.nullable(),
    poster: posterSchema.nullable().default(null),
    subchoirs: z.array(z.enum(subchoirs)),
    freeEntry: z.boolean(),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .nullable(),
    prices: z.array(priceSchema),
    bookingUrl: webUrl.nullable(),
    performances: z.array(performanceSchema).min(1),
  })
  .refine(
    (concert) =>
      concert.freeEntry
        ? !concert.bookingUrl && !concert.currency && !concert.prices.length
        : concert.currency !== null,
    "A Free-entry Event has no booking link, currency or prices; a ticketed one has a currency.",
  )
  .transform((concert) => ({
    ...concert,
    performances: concert.performances.toSorted(
      (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt),
    ),
  }));

export type Concert = z.output<typeof concertSchema>;
export type Performance = Concert["performances"][number];

const feedSchema = z.array(concertSchema);

/** Validates Bookie's feed. Throws when Bookie sends something unexpected. */
export function parseBookieFeed(json: unknown): Concert[] {
  return feedSchema.parse(json);
}

/** Bookie's origin from `BOOKIE_URL`, or null when it is missing or not a web address. */
export function bookieOrigin(value: string | undefined) {
  const url = URL.parse(value ?? "");
  return url && /^https?:$/.test(url.protocol) ? url.origin : null;
}
