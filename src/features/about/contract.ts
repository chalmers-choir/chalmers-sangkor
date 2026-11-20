import { z } from "zod";

import { requiredText, schemaContract } from "@/lib/publication/contract";

export const aboutId = "about:chalmers-sangkor";

const aboutSchema = z.object({
  body: requiredText(20000, "Skriv en presentation av kören."),
});

export type AboutContent = z.infer<typeof aboutSchema>;

export const aboutContract = schemaContract(
  aboutSchema,
  "Kontrollera presentationen av kören.",
);
