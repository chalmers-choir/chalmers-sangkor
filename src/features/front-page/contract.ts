import { z } from "zod";

import { validateImageReference } from "@/features/media/reference";
import {
  focalPoint,
  isHttpsUrl,
  requiredText,
  schemaContract,
  text,
} from "@/lib/publication/contract";

export const frontPageId = "front-page:home";

export const sectionIds = [
  "concerts",
  "choirs",
  "recruitment",
  "booking",
] as const;

export type SectionId = (typeof sectionIds)[number];

export const sectionLabels: Record<SectionId, string> = {
  concerts: "Konserter",
  choirs: "Körer",
  recruitment: "Rekrytering",
  booking: "Bokning",
};

const site = "https://chalmerssangkor.se";

/**
 * A button link: a public path on this site or a full https:// address.
 * Rejects admin and API paths, also when hidden behind URL encoding.
 */
function isButtonHref(href: string) {
  if (href.includes("\\") || /[\u0000- ]/.test(href)) return false;

  const isPath = /^\/(?!\/)[a-zA-Z0-9/_?=&%#.-]*$/.test(href);
  if (!isPath && !isHttpsUrl(href)) return false;

  try {
    let pathname = new URL(href, site).pathname;
    for (let i = 0; i < 5; i++) {
      const decoded = decodeURIComponent(pathname);
      if (decoded === pathname) break;
      pathname = decoded;
    }

    if (
      pathname.startsWith("//") ||
      pathname.includes("%") ||
      /[\\\u0000- ]/.test(pathname)
    ) {
      return false;
    }

    const normalized = new URL(pathname, site).pathname;
    return !/^\/(?:admin|api)(?:\/|$)/i.test(normalized);
  } catch {
    return false;
  }
}

const buttonSchema = z.object({
  label: requiredText(100),
  href: text(2000).refine(isButtonHref),
});

const frontPageSchema = z.object({
  title: requiredText(250),
  description: requiredText(2000),
  image: requiredText(200),
  alt: requiredText(1000),
  credit: text(1000),
  focal: focalPoint,
  primary: buttonSchema,
  secondary: buttonSchema,
  // Every section appears exactly once; the order is the page order.
  sections: z
    .array(z.object({ id: z.enum(sectionIds), visible: z.boolean() }))
    .length(sectionIds.length)
    .refine(
      (sections) =>
        new Set(sections.map((section) => section.id)).size ===
        sectionIds.length,
    ),
});

export type FrontPageContent = z.infer<typeof frontPageSchema>;

export const frontPageContract = schemaContract(
  frontPageSchema,
  "Kontrollera startsidans innehåll.",
  {
    async validateReferences(content, tx) {
      await validateImageReference(content.image, tx);
    },
  },
);
