import { validateImageReference } from "@/lib/media/reference";
import {
  PublicationError,
  type PublicationContract,
} from "@/lib/publication/store";
export const choirIds = ["mk", "dk", "kk"] as const;
export type ChoirId = (typeof choirIds)[number];
export type ChoirContent = {
  description: string;
  day: string;
  image: string;
  alt: string;
  credit: string;
};
export function choirId(id: string): ChoirId {
  if (!choirIds.includes(id as ChoirId))
    throw new PublicationError("Kören saknas.", 404);
  return id as ChoirId;
}
export const choirContract: PublicationContract<ChoirContent> = {
  parse(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw new PublicationError("Ogiltigt innehåll.", 422);
    const raw = value as Record<string, unknown>;
    const text = (key: string, max: number, required = true) => {
      const v = raw[key];
      if (typeof v !== "string" || v.length > max || (required && !v.trim()))
        throw new PublicationError("Kontrollera körens uppgifter.", 422);
      return v.trim();
    };
    return {
      description: text("description", 10000),
      day: text("day", 200),
      image: text("image", 200),
      alt: text("alt", 1000),
      credit: text("credit", 1000, false),
    };
  },
  async validateReferences(content, tx) {
    await validateImageReference(content.image, tx);
  },
};
