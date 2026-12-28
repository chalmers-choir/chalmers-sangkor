import { choirs } from "@/content/site";
import { imageAddress } from "@/features/media/contract";
import { emptyRichText, richTextFromPlain } from "@/lib/rich-text/document";

export const originalChoirImages = [
  {
    choirId: "kk",
    id: "12c8ea8a-9d3d-4e69-8c91-81e01525e001",
    mediaId: "12c8ea8a-9d3d-4e69-8c91-81e01525e000",
    file: "chamber-choir.webp",
  },
  {
    choirId: "mk",
    id: "22c8ea8a-9d3d-4e69-8c91-81e01525e001",
    mediaId: "22c8ea8a-9d3d-4e69-8c91-81e01525e000",
    file: "men-choir.webp",
  },
  {
    choirId: "dk",
    id: "32c8ea8a-9d3d-4e69-8c91-81e01525e001",
    mediaId: "32c8ea8a-9d3d-4e69-8c91-81e01525e000",
    file: "women-choir.webp",
  },
] as const;

export const originalChoirs = choirs.map((c) => ({
  id: c.id,
  slug: c.slug,
  aboutSlug: c.aboutSlug,
  content: {
    description: c.description,
    longDescription: richTextFromPlain(c.longDescription),
    conductorName: "",
    conductorAbout: emptyRichText,
    conductorImage: "",
    conductorImageAlt: "",
    conductorImageCredit: "",
    day: c.day,
    image: imageAddress(
      originalChoirImages.find((image) => image.choirId === c.id)!.id,
    ),
    alt: c.alt,
    credit: "",
  },
}));
