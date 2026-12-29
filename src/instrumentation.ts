import type { Instrumentation } from "next";

export async function register() {
  if (
    process.env.NEXT_RUNTIME !== "nodejs" ||
    process.env.NEXT_PHASE === "phase-production-build"
  )
    return;
  const { websiteRuntime } = await import("./lib/runtime");
  const runtime = websiteRuntime();
  const { startupReport } = await import("../scripts/features");
  const { initializeLogging } = await import("./lib/log");
  const log = initializeLogging(runtime.public);
  const { logRequests } = await import("./lib/request-log");
  const { logStop } = await import("./lib/stop-log");
  const { mediaStorage } = await import("./features/media/storage");
  const objects = mediaStorage(runtime);
  logRequests(log);
  log.info("app.started", {
    features: startupReport(process.env, runtime),
  });
  logStop(log);
  if (!runtime.frameworkProduction) return;
  const { mediaStore } = await import("./features/media/store");
  const { serverDatabase } = await import("./db/server");
  const { sessionStore } = await import("./lib/auth/sessions");
  // Reclaim eligible images on startup without holding up the server.
  void (async () => {
    try {
      const result = await mediaStore(serverDatabase(), objects).cleanup();
      if (result.deleted || result.failed) log.info("media.cleanup", result);
    } catch (error) {
      log.error("media.cleanup_failed", { err: error });
    }
  })();
  // Expired sessions and replay markers also get one best-effort startup pass.
  void (async () => {
    try {
      await sessionStore(serverDatabase()).cleanup();
    } catch (error) {
      log.error("auth.cleanup_failed", { err: error });
    }
  })();
  // The health page in Grafana reads these.
  const { reportChecks } = await import("@chalmers-choir/maintenance/checks");
  const { createFeatureChecks } = await import("./lib/feature-checks");
  reportChecks(createFeatureChecks(process.env, runtime), (result) =>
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
