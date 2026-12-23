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
  if (process.env.NODE_ENV !== "production") return;
  // The health page in Grafana reads these.
  const { reportChecks } = await import("@chalmers-choir/maintenance/checks");
  const { createFeatureChecks } = await import("./lib/feature-checks");
  reportChecks(createFeatureChecks(process.env), (result) =>
    log.info("feature.checked", result),
  );
}
