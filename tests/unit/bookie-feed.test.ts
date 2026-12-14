import { expect, test } from "bun:test";

import { parseBookieFeed } from "../../src/features/concerts/feed";
import {
  bookieFeed,
  freeConcert,
  ticketedConcert,
} from "../support/bookie-fixtures";

const bookie = "https://bookie.example.test";

test("a ticketed Event becomes a Concert with its prices, booking link and image", () => {
  const [concert] = parseBookieFeed([ticketedConcert(bookie)]);

  expect(concert.slug).toBe("julkonsert-2026");
  expect(concert.summary).toContain("Vasaaulan");
  expect(concert.bookingUrl).toBe(`${bookie}/events/julkonsert-2026`);
  expect(concert.prices).toEqual([
    { name: "Ordinarie", onlinePriceMinor: 15000, doorPriceMinor: 18000 },
    { name: "Student", onlinePriceMinor: 10050, doorPriceMinor: null },
  ]);
  expect(concert.image).toEqual({
    url: `${bookie}/api/events/julkonsert-2026/image/Xq3v9sKd2mPa`,
    alt: "Kören på scen i Vasaaulan.",
    credit: "CFFC, Hannah Oliv",
    focalPoint: { x: 30, y: 70 },
    width: 1024,
    height: 683,
  });
});

test("a Free-entry Event keeps a Location per Performance and no image", () => {
  const [concert] = parseBookieFeed([freeConcert()]);

  expect(concert.freeEntry).toBe(true);
  expect(concert.bookingUrl).toBeNull();
  expect(concert.image).toBeNull();
  expect(concert.performances.map((show) => show.location.venue)).toEqual([
    "Vasaaulan",
    "Göteborgs domkyrka",
  ]);
});

test("Performances are ordered by start time", () => {
  const concert = freeConcert();
  concert.performances.reverse();

  const [parsed] = parseBookieFeed([concert]);

  expect(parsed.performances[0].location.venue).toBe("Vasaaulan");
});

test("an unexpected feed shape is rejected instead of rendered", () => {
  expect(() => parseBookieFeed({ concerts: [] })).toThrow();
  expect(() =>
    parseBookieFeed([{ ...ticketedConcert(bookie), slug: "../admin" }]),
  ).toThrow();
  expect(() =>
    parseBookieFeed([
      { ...ticketedConcert(bookie), bookingUrl: "javascript:x" },
    ]),
  ).toThrow();
  expect(parseBookieFeed(bookieFeed(bookie))).toHaveLength(3);
});
