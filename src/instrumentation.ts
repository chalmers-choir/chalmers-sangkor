import type { Instrumentation } from "next";

export async function register() {
  if (
    process.env.NEXT_RUNTIME !== "nodejs" ||
    process.env.NEXT_PHASE === "phase-production-build"
  )
    return;
  const { startupReport } = await import("../scripts/features");
  const { log } = await import("./lib/log");
  const { logRequests } = await import("./lib/request-log");
  logRequests(log);
  log.info("app.started", {
    features: startupReport(process.env),
  });
  // Next.js has its own handler, which stops the server.
  process.once("SIGTERM", () =>
    log.info("app.stopping", { signal: "SIGTERM" }),
  );
  if (process.env.NODE_ENV !== "production") return;
  // The health page in Grafana reads these.
  const { reportChecks } = await import("@chalmers-choir/maintenance/checks");
  const { createFeatureChecks } = await import("./lib/feature-checks");
  reportChecks(createFeatureChecks(process.env), (result) =>
    log.info("feature.checked", result),
  );
}

/** Next.js calls this for errors in pages, route handlers and Server Actions. */
export const onRequestError: Instrumentation.onRequestError = async (
  error,
  _request,
  { routePath, routeType, revalidateReason },
) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { log } = await import("./lib/log");
  // Only the pattern, never the URL, which can carry tokens.
  log.error("request.failed", {
    route: routePath,
    routeType,
    revalidateReason,
    err: error,
  });
};
