import {
  PublicationError,
  type PublicationContract,
} from "@/lib/publication/store";

export const aboutId = "about:chalmers-sangkor";

export type AboutContent = { body: string };

export const aboutContract: PublicationContract<AboutContent> = {
  parse(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw new PublicationError("Kontrollera presentationen av kören.", 422);
    const body = (value as Record<string, unknown>).body;
    if (typeof body !== "string" || body.length > 20000 || !body.trim())
      throw new PublicationError("Skriv en presentation av kören.", 422);
    return { body: body.trim() };
  },
  async validateReferences() {},
};
