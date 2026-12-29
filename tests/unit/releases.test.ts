import { expect, mock, test } from "bun:test";

mock.module("server-only", () => ({}));

const { readReleases } = await import("@/features/changelog/releases");
import { announcementSlug } from "@/features/announcements/contract";

const versions = (...args: Parameters<typeof readReleases>) =>
  readReleases(...args).history.map((release) => release.version);

test("release history is bilingual and newest first", () => {
  expect(versions("sv", "0.0.6", "production")).toEqual(["0.0.3", "0.0.1"]);

  const [english] = readReleases("en", "0.0.6", "production").history;
  const [swedish] = readReleases("sv", "0.0.6", "production").history;
  expect(english.locale).toBe("en");
  expect(english.summary).not.toBe(swedish.summary);
});

test("a release candidate shows only where it runs, never in production", () => {
  const candidate = "0.0.7-beta.1";

  expect(versions("sv", candidate, "staging")[0]).toBe(candidate);
  expect(versions("sv", candidate, "production")).not.toContain(candidate);
  expect(versions("sv", "0.0.7", "staging")).not.toContain(candidate);
});

test("an obsolete preview environment is rejected", () => {
  const original = process.env.ENVIRONMENT;
  process.env.ENVIRONMENT = "preview";
  try {
    expect(() => versions("sv", "0.0.7-beta.1")).toThrow("Invalid ENVIRONMENT");
  } finally {
    if (original === undefined) delete process.env.ENVIRONMENT;
    else process.env.ENVIRONMENT = original;
  }
});

test("the overview announces only the running version", () => {
  const announced = (...args: Parameters<typeof readReleases>) =>
    readReleases(...args).current?.version;

  expect(announced("sv", "0.1.0", "production")).toBe("0.1.0");
  expect(announced("sv", "0.1.1", "production")).toBeUndefined();
  expect(announced("sv", "0.0.7-beta.1", "staging")).toBe("0.0.7-beta.1");
  expect(announced("sv", "0.0.7-beta.1", "production")).toBeUndefined();
});

test("announcements cannot take the changelog address", () => {
  expect(announcementSlug.safeParse("changelog").success).toBe(false);
});
