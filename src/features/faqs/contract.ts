import { z } from "zod";

import { requiredText, schemaContract, text } from "@/lib/publication/contract";

export const faqsId = "faqs:shared";

/** The rehearsal answer is written from the choir details, so it may be empty. */
export const rehearsalFaqId = "rehearsal";

const faqSchema = z
  .object({
    id: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/),
    question: requiredText(500),
    answer: text(5000),
  })
  .refine((faq) => faq.id === rehearsalFaqId || faq.answer);

const faqsSchema = z
  .array(faqSchema)
  .max(100, "Ogiltig frågelista.")
  .refine(
    (faqs) => new Set(faqs.map((faq) => faq.id)).size === faqs.length,
    "Frågorna måste ha olika identiteter.",
  );

export type Faq = z.infer<typeof faqSchema>;

export const faqsContract = schemaContract(
  faqsSchema,
  "Fyll i fråga och svar.",
);
