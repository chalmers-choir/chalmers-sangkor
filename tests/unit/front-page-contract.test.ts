import { choirs } from "../../src/content/site";
import {
  originalChoirImages,
  originalChoirs,
} from "../../src/features/choirs/seed";
import { imageAddress } from "../../src/features/media/contract";
import { expect, test } from "bun:test";
import { frontPageContract } from "../../src/features/front-page/contract";
import { originalFrontPage } from "../../src/features/front-page/seed";

test("front pages saved before Aktuellt existed get it first", () => {
  const legacy = originalFrontPage.sections.filter(
    (section) => section.id !== "announcements",
  );
  const parsed = frontPageContract.parse({
    ...originalFrontPage,
    sections: legacy,
  });

  expect(parsed.sections).toEqual([
    { id: "announcements", visible: true },
    ...legacy,
  ]);
});

test("composition keeps precisely the existing sections and a safe fixed hero", () => {
  expect(frontPageContract.parse(originalFrontPage)).toEqual(originalFrontPage);
  expect(() =>
    frontPageContract.parse({ ...originalFrontPage, sections: [] }),
  ).toThrow();
  expect(() =>
    frontPageContract.parse({
      ...originalFrontPage,
      sections: [
        originalFrontPage.sections[0],
        ...originalFrontPage.sections.slice(0, 3),
      ],
    }),
  ).toThrow();
  expect(() =>
    frontPageContract.parse({
      ...originalFrontPage,
      primary: { label: "Test", href: "javascript:alert(1)" },
    }),
  ).toThrow();
  expect(() =>
    frontPageContract.parse({ ...originalFrontPage, focal: { x: 101, y: 50 } }),
  ).toThrow();
});

test("hero actions accept public navigation and refuse normalized private destinations", () => {
  for (const href of [
    "/admin/",
    "/api/admin/media/",
    "/konserter/../admin/",
    "/%61dmin/",
    "/%2561dmin/",
    "https://choir.chs.chalmers.se/admin/",
    "https://example.com/api/admin/",
    "//example.com/",
    "https://example.com/\\admin/",
  ]) {
    expect(() =>
      frontPageContract.parse({
        ...originalFrontPage,
        primary: { label: "Test", href },
      }),
    ).toThrow();
  }
  for (const href of [
    "/konserter/",
    "/sok-till-koren/",
    "https://example.com/tickets?concert=42",
  ]) {
    expect(
      frontPageContract.parse({
        ...originalFrontPage,
        primary: { label: "Test", href },
      }).primary.href,
    ).toBe(href);
  }
});

test("initial choir publications select their own distinct photo", () => {
  expect(new Set(originalChoirs.map(({ content }) => content.image)).size).toBe(
    3,
  );
  for (const choir of choirs) {
    const image = originalChoirImages.find(
      (item) => item.choirId === choir.id,
    )!;
    expect("/images/" + image.file).toBe(choir.image);
    expect(
      originalChoirs.find((item) => item.id === choir.id)?.content.image,
    ).toBe(imageAddress(image.id));
  }
});
