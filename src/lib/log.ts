import { createLogger } from "@chalmers-choir/logging";
import type { PublicRuntime } from "@chalmers-choir/runtime";

/** Pass IDs and counts as fields, never credentials, names or editorial content. */
export let log = createLogger({ service: "chalmers-sangkor" });

/** Bootstrap logging remains available before runtime validation and in standalone scripts. */
export function initializeLogging(runtime: PublicRuntime) {
  return (log = createLogger({ runtime }));
}
