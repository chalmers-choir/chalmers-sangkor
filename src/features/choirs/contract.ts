import { validateImageReference } from "@/features/media/reference";
import {
  PublicationError,
  type PublicationContract,
} from "@/lib/publication/store";
export const choirIds = ["mk", "dk", "kk"] as const;
export type ChoirId = (typeof choirIds)[number];
export type ChoirContent = {
  description: string;
  longDescription: string;
  conductorName: string;
  conductorAbout: string;
  conductorImage: string;
  conductorImageAlt: string;
  conductorImageCredit: string;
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
      if (v === undefined && !required) return "";
      if (typeof v !== "string" || v.length > max || (required && !v.trim()))
        throw new PublicationError("Kontrollera körens uppgifter.", 422);
      return v.trim();
    };
    return {
      description: text("description", 1000),
      // Older publication snapshots have only the short overview copy.
      longDescription: text("longDescription", 10000, false),
      conductorName: text("conductorName", 200, false),
      // Carry legacy conductor text forward as the new About field.
      conductorAbout:
        raw.conductorAbout === undefined
          ? text("conductor", 10000, false)
          : text("conductorAbout", 10000, false),
      conductorImage: text("conductorImage", 200, false),
      conductorImageAlt: text("conductorImageAlt", 1000, false),
      conductorImageCredit: text("conductorImageCredit", 1000, false),
      day: text("day", 200),
      image: text("image", 200),
      alt: text("alt", 1000),
      credit: text("credit", 1000, false),
    };
  },
  async validateReferences(content, tx) {
    await validateImageReference(content.image, tx);
    if (content.conductorImage)
      await validateImageReference(content.conductorImage, tx);
  },
};
