import { expect, test } from "bun:test";

import {
  bookieOrigin,
  parseBookieFeed,
} from "../../src/features/concerts/feed";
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

test("a feed saved before Bookie had posters and directions still validates", () => {
  const concert = ticketedConcert(bookie);
  const performances = concert.performances.map((performance) => ({
    ...performance,
    location: { venue: "Vasaaulan", address: "Universitetsplatsen 1" },
  }));
  const [parsed] = parseBookieFeed([
    { ...concert, poster: undefined, performances },
  ]);

  expect(parsed.poster).toBeNull();
  expect(parsed.performances[0].location.directions).toBeNull();
});

test("a Free-entry Event keeps a Location per Performance and no image", () => {
  const [concert] = parseBookieFeed([freeConcert()]);

  expect(concert.freeEntry).toBe(true);
  expect(concert.bookingUrl).toBeNull();
  expect(concert.image).toBeNull();
  expect(
    concert.performances.map((performance) => performance.location.venue),
  ).toEqual(["Vasaaulan", "Göteborgs domkyrka"]);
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

test("a currency or Location the page cannot show is rejected", () => {
  const ticketed = ticketedConcert(bookie);
  expect(() =>
    parseBookieFeed([{ ...ticketed, currency: "kronor" }]),
  ).toThrow();
  expect(() =>
    parseBookieFeed([
      {
        ...ticketed,
        performances: [
          {
            ...ticketed.performances[0],
            location: { venue: "", address: "Hörsalsvägen 1" },
          },
        ],
      },
    ]),
  ).toThrow();
});

test("a Free-entry Concert never carries a booking link, currency or prices", () => {
  const free = freeConcert();
  const ticketed = ticketedConcert(bookie);

  expect(() =>
    parseBookieFeed([{ ...free, bookingUrl: ticketed.bookingUrl }]),
  ).toThrow();
  expect(() => parseBookieFeed([{ ...free, currency: "SEK" }])).toThrow();
  expect(() =>
    parseBookieFeed([{ ...free, prices: ticketed.prices }]),
  ).toThrow();
  expect(() => parseBookieFeed([{ ...ticketed, currency: null }])).toThrow();
});

test("a missing or malformed Bookie address is a settings error, not an outage", () => {
  expect(bookieOrigin("https://bookie.example/path")).toBe(
    "https://bookie.example",
  );
  for (const value of [undefined, "", "bookie.example", "ftp://bookie.example"])
    expect(bookieOrigin(value)).toBeNull();
});
