import { log } from "@/lib/log";

import { PublicationError } from "./store";

export type RefreshOutcome<State> =
  | { refreshStatus: "clear" | "pending"; state: State }
  | { refreshStatus: "unknown" };

export async function settlePublication<
  State extends { refreshPending: boolean },
>(
  store: {
    refresh(
      id: string,
      invalidate: (paths: string[]) => Promise<void>,
    ): Promise<void>;
    read(id: string): Promise<State>;
  },
  id: string,
  invalidate: (paths: string[]) => Promise<void>,
  commit?: () => Promise<unknown>,
): Promise<RefreshOutcome<State>> {
  if (commit) await commit();

  try {
    await store.refresh(id, invalidate);
  } catch (error) {
    log.error("content.refresh_failed", { contentId: id, err: error });
    // The pending revision is durable. A concurrent refresh may already have cleared it.
  }

  try {
    const state = await store.read(id);
    return {
      refreshStatus: state.refreshPending ? "pending" : "clear",
      state,
    };
  } catch (error) {
    if (!commit && error instanceof PublicationError && error.status === 404)
      throw error;
    log.error("content.status_unknown", { contentId: id, err: error });
    return { refreshStatus: "unknown" };
  }
}
