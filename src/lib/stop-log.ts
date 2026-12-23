import type { Logger } from "@chalmers-choir/logging";

/** Next.js has its own handler, which stops the server. */
export function logStop(logger: Logger) {
  process.once("SIGTERM", () =>
    logger.info("app.stopping", { signal: "SIGTERM" }),
  );
}
