import { choirs } from "./site";
import { imageAddress } from "@/lib/media/contract";
export const originalChoirImages = [
  {
    id: "12c8ea8a-9d3d-4e69-8c91-81e01525e001",
    mediaId: "12c8ea8a-9d3d-4e69-8c91-81e01525e000",
    file: "chamber-choir.webp",
  },
  {
    id: "22c8ea8a-9d3d-4e69-8c91-81e01525e001",
    mediaId: "22c8ea8a-9d3d-4e69-8c91-81e01525e000",
    file: "men-choir.webp",
  },
  {
    id: "32c8ea8a-9d3d-4e69-8c91-81e01525e001",
    mediaId: "32c8ea8a-9d3d-4e69-8c91-81e01525e000",
    file: "women-choir.webp",
  },
] as const;
export const originalChoirs = choirs.map((c) => ({
  id: c.id,
  content: {
    description: c.description,
    day: c.day,
    image: imageAddress(
      originalChoirImages.find((image) => c.image.endsWith(image.file))!.id,
    ),
    alt: c.alt,
    credit: "",
  },
}));
