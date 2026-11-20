import {
  PublicationError,
  type PublicationContract,
} from "@/lib/publication/store";

export type Banner = {
  enabled: boolean;
  text: string;
  url: string;
  color: string;
  scroll: boolean;
};
export const bannerId = "banner:shared";
export const defaultBanner: Banner = {
  enabled: false,
  text: "",
  url: "",
  color: "#f5cf49",
  scroll: false,
};
export const bannerContract: PublicationContract<Banner> = {
  parse(value) {
    if (!value || typeof value !== "object")
      throw new PublicationError("Ogiltig banner.", 422);
    const { enabled, text, url, color, scroll } = value as Record<
      string,
      unknown
    >;
    if (
      typeof enabled !== "boolean" ||
      typeof scroll !== "boolean" ||
      typeof text !== "string" ||
      text.length > 300 ||
      (enabled && !text.trim()) ||
      typeof url !== "string" ||
      url.length > 2048 ||
      typeof color !== "string" ||
      !/^#[0-9a-fA-F]{6}$/.test(color)
    )
      throw new PublicationError("Kontrollera bannerns text och färg.", 422);
    const link = url.trim();
    if (/[\\\u0000-\u001f\u007f]/.test(link))
      throw new PublicationError("Ogiltig länk.", 422);
    if (link && !/^\/(?!\/)/.test(link)) {
      try {
        if (!["http:", "https:"].includes(new URL(link).protocol))
          throw new Error();
      } catch {
        throw new PublicationError(
          "Ange en relativ länk eller en http- eller https-adress.",
          422,
        );
      }
    }
    return { enabled, text: text.trim(), url: link, color, scroll };
  },
  async validateReferences() {},
};

export function bannerTextColor(hex: string) {
  const channels = [1, 3, 5]
    .map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const luminance =
    0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  return luminance > Math.sqrt(0.0525) - 0.05 ? "#000000" : "#ffffff";
}
