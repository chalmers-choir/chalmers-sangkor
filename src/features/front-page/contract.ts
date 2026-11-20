import { validateImageReference } from "@/features/media/reference";
import {
  PublicationError,
  type PublicationContract,
} from "@/lib/publication/store";
export const frontPageId = "front-page:home";
export const sectionIds = [
  "concerts",
  "choirs",
  "recruitment",
  "booking",
] as const;
export type SectionId = (typeof sectionIds)[number];
export const sectionLabels: Record<SectionId, string> = {
  concerts: "Konserter",
  choirs: "Körer",
  recruitment: "Rekrytering",
  booking: "Bokning",
};
export type FrontPageContent = {
  title: string;
  description: string;
  image: string;
  alt: string;
  credit: string;
  focal: { x: number; y: number };
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
  sections: { id: SectionId; visible: boolean }[];
};
export const frontPageContract: PublicationContract<FrontPageContent> = {
  parse(value) {
    const fail = (): never => {
      throw new PublicationError("Kontrollera startsidans innehåll.", 422);
    };
    if (!value || typeof value !== "object" || Array.isArray(value))
      return fail();
    const raw = value as Record<string, unknown>;
    function text(key: string, max: number, required = true) {
      const v = raw[key];
      if (typeof v !== "string" || v.length > max || (required && !v.trim()))
        return fail();
      return v.trim();
    }
    function button(value: unknown) {
      if (!value || typeof value !== "object") return fail();
      const b = value as Record<string, unknown>;
      if (
        typeof b.label !== "string" ||
        !b.label.trim() ||
        b.label.length > 100 ||
        typeof b.href !== "string" ||
        b.href.length > 2000
      )
        return fail();
      const href = b.href.trim();
      if (href.includes("\\") || /[\u0000-\u0020]/.test(href)) return fail();
      if (!/^\/(?!\/)[a-zA-Z0-9/_?=&%#.-]*$/.test(href)) {
        try {
          const url = new URL(href);
          if (url.protocol !== "https:" || url.username || url.password)
            return fail();
        } catch {
          return fail();
        }
      }
      try {
        const url = new URL(href, "https://chalmerssangkor.se");
        let pathname = url.pathname;
        for (let i = 0; i < 5; i++) {
          const decoded = decodeURIComponent(pathname);
          if (decoded === pathname) break;
          pathname = decoded;
        }
        if (
          pathname.startsWith("//") ||
          pathname.includes("%") ||
          /[\\\u0000-\u0020]/.test(pathname)
        )
          return fail();
        const normalized = new URL(pathname, "https://chalmerssangkor.se")
          .pathname;
        if (/^\/(?:admin|api)(?:\/|$)/i.test(normalized)) return fail();
      } catch {
        return fail();
      }
      return { label: b.label.trim(), href };
    }
    const focal = raw.focal as { x?: unknown; y?: unknown } | undefined;
    if (
      !focal ||
      typeof focal.x !== "number" ||
      typeof focal.y !== "number" ||
      !Number.isFinite(focal.x) ||
      !Number.isFinite(focal.y) ||
      focal.x < 0 ||
      focal.x > 100 ||
      focal.y < 0 ||
      focal.y > 100
    )
      return fail();
    if (!Array.isArray(raw.sections) || raw.sections.length !== 4)
      return fail();
    const sections = raw.sections.map((entry) => {
      if (
        !entry ||
        typeof entry !== "object" ||
        !sectionIds.includes(entry.id) ||
        typeof entry.visible !== "boolean"
      )
        return fail();
      return { id: entry.id as SectionId, visible: entry.visible as boolean };
    });
    if (new Set(sections.map((s) => s.id)).size !== 4) return fail();
    return {
      title: text("title", 250),
      description: text("description", 2000),
      image: text("image", 200),
      alt: text("alt", 1000),
      credit: text("credit", 1000, false),
      focal: { x: focal.x, y: focal.y },
      primary: button(raw.primary),
      secondary: button(raw.secondary),
      sections,
    };
  },
  async validateReferences(value, tx) {
    await validateImageReference(value.image, tx);
  },
};
