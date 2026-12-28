import { z } from "zod";

import { validateImageReference } from "@/features/media/reference";
import {
  focalPoint,
  isPublicHref,
  requiredText,
  schemaContract,
  text,
} from "@/lib/publication/contract";

export const frontPageId = "front-page:home";

export const sectionIds = [
  "announcements",
  "concerts",
  "choirs",
  "recruitment",
  "booking",
] as const;

export type SectionId = (typeof sectionIds)[number];

export const sectionLabels: Record<SectionId, string> = {
  announcements: "Aktuellt",
  concerts: "Konserter",
  choirs: "Körer",
  recruitment: "Rekrytering",
  booking: "Bokning",
};

const buttonSchema = z.object({
  label: requiredText(100),
  href: text(2000).refine(isPublicHref),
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
  sections: z.preprocess(
    withAnnouncements,
    z
      .array(z.object({ id: z.enum(sectionIds), visible: z.boolean() }))
      .length(sectionIds.length)
      .refine(
        (sections) =>
          new Set(sections.map((section) => section.id)).size ===
          sectionIds.length,
      ),
  ),
});

/**
 * Front pages saved before Announcements existed list the four other
 * sections. Aktuellt goes first for them, where new posts are seen.
 */
function withAnnouncements(sections: unknown) {
  if (!Array.isArray(sections)) return sections;
  if (sections.length !== sectionIds.length - 1) return sections;
  if (sections.some((section) => section?.id === "announcements")) {
    return sections;
  }

  return [{ id: "announcements", visible: true }, ...sections];
}

export type FrontPageContent = z.infer<typeof frontPageSchema>;

export const frontPageContract = schemaContract(
  frontPageSchema,
  "Kontrollera startsidans innehåll.",
  {
    async validateReferences(content, tx) {
      if (content.image !== "/images/choir-outdoors.webp")
        await validateImageReference(content.image, tx);
    },
  },
);
