import { expect, test } from "bun:test";

import { readReleases } from "@/features/changelog/releases";
import { announcementSlug } from "@/features/announcements/contract";

test("owner history includes bilingual releases in reverse date order", () => {
  const releases = readReleases();
  expect(releases.length).toBeGreaterThan(0);
  const dates = releases.map((entry) => entry.date);
  expect(dates).toEqual([...dates].sort().reverse());
});

test("announcements cannot take the changelog address", () => {
  expect(announcementSlug.safeParse("changelog").success).toBe(false);
});
