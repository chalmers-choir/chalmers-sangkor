import { z } from "zod";

import {
  httpsUrl,
  requiredText,
  schemaContract,
  text,
} from "@/lib/publication/contract";
import { PublicationError } from "@/lib/publication/store";

export const recruitmentId = "recruitment:joint";

const link = httpsUrl("Länken måste vara en fullständig https-adress.");

const recruitmentSchema = z
  .object({
    semester: requiredText(10000),
    status: z.enum(["open", "closed"], "Välj öppen eller stängd ansökan."),
    // Kept in snapshots even though the heading is now curated in code.
    title: text(10000).default(""),
    description: text(10000).optional(),
    applicationText: text(10000).optional(),
    applicationUrl: link.default(""),
    interestText: text(10000).optional(),
    interestUrl: link.default(""),
  })
  // Older snapshots had one description; it seeds both status texts.
  .transform((input) => {
    const description =
      input.description ?? input.applicationText ?? input.interestText ?? "";

    return {
      ...input,
      description,
      applicationText: input.applicationText ?? description,
      interestText: input.interestText ?? description,
    };
  });

export type RecruitmentContent = z.infer<typeof recruitmentSchema>;

export const recruitmentContract = schemaContract(
  recruitmentSchema,
  "Fyll i alla textfält.",
  { validatePublication: validateRecruitmentPublication },
);

export function validateRecruitmentPublication(content: RecruitmentContent) {
  const selected = selectedRecruitment(content);
  if (!selected.text || !selected.url) {
    throw new PublicationError(
      "Ange text och länk för den valda ansökningsstatusen före publicering.",
      422,
    );
  }
}

/** The text and link shown for the current application status. */
export function selectedRecruitment(content: RecruitmentContent) {
  return content.status === "open"
    ? { text: content.applicationText, url: content.applicationUrl }
    : { text: content.interestText, url: content.interestUrl };
}
