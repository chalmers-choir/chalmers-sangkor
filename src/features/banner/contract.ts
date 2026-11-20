import { z } from "zod";

import { schemaContract, text } from "@/lib/publication/contract";

export const bannerId = "banner:shared";

/** A relative path, or a full http:// or https:// address. */
function isBannerLink(value: string) {
  if (!value || /^\/(?!\/)/.test(value)) return true;

  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

const bannerSchema = z
  .object({
    enabled: z.boolean(),
    text: text(300),
    url: text(2048)
      .refine((url) => !/[\\\u0000-\u001f\u007f]/.test(url), "Ogiltig länk.")
      .refine(
        isBannerLink,
        "Ange en relativ länk eller en http- eller https-adress.",
      ),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    scroll: z.boolean(),
  })
  .refine((banner) => !banner.enabled || banner.text);

export type Banner = z.infer<typeof bannerSchema>;

export const defaultBanner: Banner = {
  enabled: false,
  text: "",
  url: "",
  color: "#f5cf49",
  scroll: false,
};

export const bannerContract = schemaContract(
  bannerSchema,
  "Kontrollera bannerns text och färg.",
);

/** Black or white, whichever reads better on the banner color. */
export function bannerTextColor(hex: string) {
  const channels = [1, 3, 5]
    .map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const luminance =
    0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];

  return luminance > Math.sqrt(0.0525) - 0.05 ? "#000000" : "#ffffff";
}
