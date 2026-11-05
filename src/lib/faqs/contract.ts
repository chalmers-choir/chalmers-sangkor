import {
  PublicationError,
  type PublicationContract,
} from "@/lib/publication/store";
export type Faq = { id: string; question: string; answer: string };
export const faqsId = "faqs:shared";
export const rehearsalFaqId = "rehearsal";
export const faqsContract: PublicationContract<Faq[]> = {
  parse(value) {
    if (!Array.isArray(value) || value.length > 100)
      throw new PublicationError("Ogiltig frågelista.", 422);
    const result = value.map((entry): Faq => {
      if (!entry || typeof entry !== "object")
        throw new PublicationError("Ogiltig fråga.", 422);
      const { id, question, answer } = entry as Record<string, unknown>;
      if (
        typeof id !== "string" ||
        !/^[a-zA-Z0-9-]{1,80}$/.test(id) ||
        typeof question !== "string" ||
        !question.trim() ||
        question.length > 500 ||
        typeof answer !== "string" ||
        answer.length > 5000 ||
        (id !== rehearsalFaqId && !answer.trim())
      )
        throw new PublicationError("Fyll i fråga och svar.", 422);
      return { id, question: question.trim(), answer: answer.trim() };
    });
    if (new Set(result.map((f) => f.id)).size !== result.length)
      throw new PublicationError("Frågorna måste ha olika identiteter.", 422);
    return result;
  },
  async validateReferences() {},
};
