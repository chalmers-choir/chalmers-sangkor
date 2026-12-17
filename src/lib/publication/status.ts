export type PageStatus = "published" | "changes" | "draft" | "hidden";

/** Summarises a unit's state as one word for page lists. */
export function pageStatus(state: {
  working: unknown;
  current: unknown;
  hidden: boolean;
}): PageStatus {
  if (state.current === null) return "draft";
  if (state.hidden) return "hidden";
  if (JSON.stringify(state.working) !== JSON.stringify(state.current)) {
    return "changes";
  }

  return "published";
}
