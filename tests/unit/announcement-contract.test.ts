import { expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";

import {
  announcementContract,
  isOnFrontPage,
  newAnnouncement,
  reservedSlugs,
  slugFromTitle,
  swedishDate,
} from "../../src/features/announcements/contract";

test("an address is lower-case words joined by hyphens", () => {
  expect(newAnnouncement("Jubileum", "jubileum-2027").slug).toBe(
    "jubileum-2027",
  );
  for (const slug of [
    "",
    "a",
    "Jubileum",
    "jubileum--2027",
    "-jubileum",
    "jubileum/2027",
    "jubiléum",
    "konserter",
    "admin",
  ]) {
    expect(() => newAnnouncement("Jubileum", slug)).toThrow();
  }
});

/** Whether a folder in the app directory holds a page or route handler. */
function servesRoutes(directory: string): boolean {
  return readdirSync(directory, { withFileTypes: true }).some((entry) => {
    if (entry.isDirectory()) return servesRoutes(join(directory, entry.name));
    return /^(page|route)\.tsx?$/.test(entry.name);
  });
}

function topLevelRoutes(directory: string) {
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !/^[([]/.test(entry.name))
    .filter((entry) => servesRoutes(join(directory, entry.name)))
    .map((entry) => entry.name);
}

test("every top-level path the site serves is reserved", () => {
  const publicFolders = readdirSync("public", { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  const segments = [
    ...topLevelRoutes("src/app"),
    ...topLevelRoutes("src/app/(public)"),
    ...publicFolders,
  ];

  expect(segments.filter((name) => !reservedSlugs.includes(name))).toEqual([]);
});

test("a title suggests an address without Swedish letters", () => {
  expect(slugFromTitle("Höstens öppna repetition – välkommen!")).toBe(
    "hostens-oppna-repetition-valkommen",
  );
  expect(slugFromTitle("  ÅÄÖ  ")).toBe("aao");
});

test("publishing needs some text", () => {
  const empty = newAnnouncement("Jubileum", "jubileum");
  expect(() => announcementContract.validatePublication!(empty)).toThrow(
    "Skriv sidans text",
  );
});

test("the front page shows an Announcement through its last day in Sweden", () => {
  const content = {
    ...newAnnouncement("Jubileum", "jubileum"),
    frontPageUntil: "2027-01-31",
  };

  expect(isOnFrontPage(content, "2027-01-31")).toBe(true);
  expect(isOnFrontPage(content, "2027-02-01")).toBe(false);
  expect(isOnFrontPage({ ...content, frontPageUntil: "" }, "2099-01-01")).toBe(
    true,
  );
  expect(
    isOnFrontPage({ ...content, showOnFrontPage: false }, "2027-01-01"),
  ).toBe(false);
  // 23.30 UTC on 31 January is already 1 February in Sweden.
  expect(swedishDate(new Date("2027-01-31T23:30:00Z"))).toBe("2027-02-01");
});
