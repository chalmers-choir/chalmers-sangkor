import { z } from "zod";

import {
  validateImageReference,
  validateRichTextImages,
} from "@/features/media/reference";
import { requiredText, schemaContract, text } from "@/lib/publication/contract";
import { PublicationError } from "@/lib/publication/store";
import {
  emptyRichText,
  richText,
  richTextFromPlain,
} from "@/lib/rich-text/document";

export const choirIds = ["mk", "dk", "kk"] as const;
export type ChoirId = (typeof choirIds)[number];

export function choirId(id: string): ChoirId {
  if (!choirIds.includes(id as ChoirId)) {
    throw new PublicationError("Kören saknas.", 404);
  }

  return id as ChoirId;
}

const choirSchema = z
  .object({
    description: requiredText(1000),
    // Older snapshots have only the short overview copy.
    longDescription: richText().default(emptyRichText),
    conductorName: text(200).default(""),
    conductorAbout: richText().optional(),
    // Older snapshots called the conductor text `conductor`.
    conductor: text(10000).optional(),
    conductorImage: text(200).default(""),
    conductorImageAlt: text(1000).default(""),
    conductorImageCredit: text(1000).default(""),
    day: requiredText(200),
    image: requiredText(200),
    alt: requiredText(1000),
    credit: text(1000).default(""),
  })
  .transform(({ conductor, conductorAbout, ...choir }) => ({
    ...choir,
    conductorAbout: conductorAbout ?? richTextFromPlain(conductor ?? ""),
  }));

export type ChoirContent = z.infer<typeof choirSchema>;

export const choirContract = schemaContract(
  choirSchema,
  "Kontrollera körens uppgifter.",
  {
    async validateReferences(content, tx) {
      if (
        ![
          "/images/chamber-choir.webp",
          "/images/men-choir.webp",
          "/images/women-choir.webp",
        ].includes(content.image)
      )
        await validateImageReference(content.image, tx);
      await validateRichTextImages(content.longDescription, tx);
      await validateRichTextImages(content.conductorAbout, tx);
      if (content.conductorImage) {
        await validateImageReference(content.conductorImage, tx);
      }
    },
  },
);
