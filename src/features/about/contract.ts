import { z } from "zod";

import { validateRichTextImages } from "@/features/media/reference";
import { schemaContract, text } from "@/lib/publication/contract";
import { isEmptyRichText, richText } from "@/lib/rich-text/document";

export const aboutId = "about:chalmers-sangkor";

export const defaultAboutHeading = "En kör att höra till.";

const aboutSchema = z.object({
  // Snapshots saved before the heading was editable have none.
  heading: text(200).default(defaultAboutHeading),
  body: richText().refine(
    (body) => !isEmptyRichText(body),
    "Skriv en presentation av kören.",
  ),
});

export type AboutContent = z.infer<typeof aboutSchema>;

export const aboutContract = schemaContract(
  aboutSchema,
  "Kontrollera presentationen av kören.",
  {
    async validateReferences(content, tx) {
      await validateRichTextImages(content.body, tx);
    },
  },
);
