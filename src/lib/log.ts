import { createLogger } from "@chalmers-choir/logging";

/** Pass IDs and counts as fields, never credentials, names or editorial content. */
export const log = createLogger({ service: "chalmers-sangkor" });
