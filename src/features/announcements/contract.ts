import { z } from "zod";

import {
  validateImageReference,
  validateRichTextImages,
} from "@/features/media/reference";
import { requiredText, schemaContract, text } from "@/lib/publication/contract";
import { PublicationError } from "@/lib/publication/store";
import {
  emptyRichText,
  isEmptyRichText,
  richText,
} from "@/lib/rich-text/document";

export const announcementKind = "announcement";

/**
 * First path segments the site already uses. An Announcement's address sits
 * at the top level, so it must never take one of these.
 */
export const reservedSlugs = [
  "_next",
  "admin",
  "api",
  "changelog",
  "images",
  "konserter",
  "kontakta-oss",
  "media",
  "om-oss",
  "sok-till-koren",
];

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const announcementSlug = z
  .string()
  .trim()
  .min(2, "Adressen behöver minst två tecken.")
  .max(80, "Adressen får vara högst 80 tecken.")
  .regex(
    slugPattern,
    "Adressen får bara innehålla a–z, siffror och bindestreck.",
  )
  .refine(
    (slug) => !reservedSlugs.includes(slug),
    "Adressen används redan av en annan del av webbplatsen.",
  );

/** Suggests an address from a title: "Höstens öppna repetition" → "hostens-oppna-repetition". */
export function slugFromTitle(title: string) {
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}

const announcementSchema = z.object({
  title: requiredText(200, "Skriv en rubrik."),
  slug: announcementSlug,
  summary: text(400).default(""),
  image: text(200).default(""),
  imageAlt: text(1000).default(""),
  imageCredit: text(1000).default(""),
  body: richText().default(emptyRichText),
  showOnFrontPage: z.boolean().default(true),
  // The last day on the front page, as YYYY-MM-DD. Empty means no end.
  frontPageUntil: z
    .union([z.literal(""), z.iso.date("Välj ett giltigt datum.")])
    .default(""),
});

export type AnnouncementContent = z.infer<typeof announcementSchema>;

export const announcementContract = schemaContract(
  announcementSchema,
  "Kontrollera sidans innehåll.",
  {
    validatePublication(content) {
      if (isEmptyRichText(content.body)) {
        throw new PublicationError(
          "Skriv sidans text innan du publicerar.",
          422,
        );
      }
    },
    async validateReferences(content, tx) {
      if (content.image) await validateImageReference(content.image, tx);
      await validateRichTextImages(content.body, tx);
    },
  },
);

/** A new, empty Announcement with the title and address the owner chose. */
export function newAnnouncement(title: string, slug: string) {
  return announcementContract.parse({ title, slug });
}

/** Today's date in Sweden, as YYYY-MM-DD. */
export function swedishDate(now: Date) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Stockholm",
  }).format(now);
}

/** Whether a published Announcement belongs on the front page on `today`. */
export function isOnFrontPage(content: AnnouncementContent, today: string) {
  if (!content.showOnFrontPage) return false;
  if (!content.frontPageUntil) return true;

  return content.frontPageUntil >= today;
}

/** "18 december 2026", for when an Announcement was published. */
export function publishedDate(publishedAt: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Stockholm",
  }).format(new Date(publishedAt));
}
