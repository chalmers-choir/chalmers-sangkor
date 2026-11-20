import pages from "./history-pages.json";

export const historyRoutes = [
  {
    key: "csk",
    slug: "chalmers-sangkorens-historia",
    label: "Chalmers Sångkör",
    aboutSlug: null,
    accent: "#000000",
  },
  {
    key: "dk",
    slug: "damkorens-historia",
    label: "Damkören",
    aboutSlug: "damkoren",
    accent: "#f6df70",
  },
  {
    key: "mk",
    slug: "manskorens-historia",
    label: "Manskören",
    aboutSlug: "manskoren",
    accent: "#98d8a6",
  },
  {
    key: "kk",
    slug: "kammarkorens-historia",
    label: "Kammarkören",
    aboutSlug: "kammarkoren",
    accent: "#87b8ff",
  },
] as const;

export type HistoryKey = (typeof historyRoutes)[number]["key"];

export type HistoryBlock =
  | { type: "paragraph" | "heading" | "quote"; text: string }
  | { type: "rule" }
  | { type: "image"; src: string; alt: string; caption?: string };

export type HistoryPageData = {
  title: string;
  source: string;
  hero: string | null;
  blocks: HistoryBlock[];
  sourceImages: string[];
};

const pageContent = pages as Record<HistoryKey, HistoryPageData>;

export function historyPageForSlug(slug: string) {
  const route = historyRoutes.find((page) => page.slug === slug);
  return route ? { ...route, ...pageContent[route.key] } : null;
}
