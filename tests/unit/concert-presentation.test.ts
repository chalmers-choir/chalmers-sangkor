import { expect, test } from "bun:test";

import {
  parseBookieFeed,
  type Concert,
} from "../../src/features/concerts/feed";
import {
  concertCollections,
  concertPresentation,
} from "../../src/features/concerts/presentation";
import { freeConcert, ticketedConcert } from "../support/bookie-fixtures";

const bookie = "https://bookie.example.test";

function concert(slug: string, startTimes: string[]): Concert {
  const [base] = parseBookieFeed([freeConcert()]);
  return {
    ...base,
    slug,
    performances: startTimes.map((startsAt) => ({
      ...base.performances[0],
      startsAt,
    })),
  };
}

const spaces = (value: string) => value.replaceAll(" ", " ");

test("Concert classification follows the final Stockholm calendar day across DST", () => {
  const dst = concert("dst", ["2027-03-28T00:30:00Z", "2027-03-28T20:30:00Z"]);

  expect(
    concertCollections([dst], new Date("2027-03-28T21:59:59Z")).upcoming,
  ).toHaveLength(1);
  expect(
    concertCollections([dst], new Date("2027-03-28T22:00:00Z")).archive,
  ).toHaveLength(1);

  const autumn = concert("autumn", ["2027-10-31T22:30:00Z"]);
  expect(
    concertCollections([autumn], new Date("2027-10-31T22:59:59Z")).upcoming,
  ).toHaveLength(1);
  expect(
    concertCollections([autumn], new Date("2027-10-31T23:00:00Z")).archive,
  ).toHaveLength(1);
});

test("the next remaining Performance orders upcoming Concerts; past Concerts are never featured", () => {
  const ongoing = concert("ongoing", [
    "2027-03-01T17:00:00Z",
    "2027-04-04T16:00:00Z",
  ]);
  const sooner = concert("sooner", ["2027-04-02T16:00:00Z"]);
  const past = concert("past", ["2027-03-20T17:00:00Z"]);
  const now = new Date("2027-04-01T12:00:00Z");

  const current = concertCollections([ongoing, past, sooner], now);

  expect(current.upcoming.map((value) => value.slug)).toEqual([
    "sooner",
    "ongoing",
  ]);
  expect(current.archive.map((value) => value.slug)).toEqual(["past"]);
  expect(concertCollections([past], now).featured).toBeNull();
});

test("prices are shown in kronor with an optional door price", () => {
  const [ticketed] = parseBookieFeed([ticketedConcert(bookie)]);

  const { prices } = concertPresentation(ticketed);

  expect(
    prices.map((price) => ({
      ...price,
      online: spaces(price.online),
      door: price.door && spaces(price.door),
    })),
  ).toEqual([
    { name: "Ordinarie", online: "150 kr", door: "180 kr" },
    { name: "Student", online: "100,50 kr", door: null },
  ]);
});

test("each Performance shows its own Location and local time", () => {
  const [free] = parseBookieFeed([
    {
      ...freeConcert(),
      performances: [
        {
          startsAt: "2027-05-01T15:00:00.000Z",
          timeZone: "Europe/Stockholm",
          location: { venue: "Vasaaulan", address: "Gatan 1, Göteborg" },
        },
        {
          startsAt: "2027-05-02T15:00:00.000Z",
          timeZone: "Europe/Stockholm",
          location: { venue: "Domkyrkan", address: "Kyrkogatan 28, Göteborg" },
        },
      ],
    },
  ]);

  const presented = concertPresentation(free);

  expect(presented.performances).toMatchObject([
    { day: "Lördag 1 maj", time: "17.00", location: { venue: "Vasaaulan" } },
    { day: "Söndag 2 maj", time: "17.00", location: { venue: "Domkyrkan" } },
  ]);
  expect(presented.locations.map((location) => location.venue)).toEqual([
    "Vasaaulan",
    "Domkyrkan",
  ]);
  expect(presented.stampDays).toBe("1–2");
  expect(presented.stampMonth).toBe("maj 2027");
});

test("the feature summary counts Performances and names the Advent weekend", () => {
  const advent = concert("advent", [
    "2027-11-27T17:00:00Z",
    "2027-11-28T15:00:00Z",
  ]);
  const spring = concert("spring", ["2027-05-01T15:00:00Z"]);

  expect(concertPresentation(advent).featureSummary).toBe(
    "Två föreställningar under adventshelgen",
  );
  expect(concertPresentation(spring).featureSummary).toBe("En föreställning");
});
