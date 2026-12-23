export async function register() {
  if (
    process.env.NEXT_RUNTIME !== "nodejs" ||
    process.env.NEXT_PHASE === "phase-production-build"
  )
    return;
  const { startupReport } = await import("../scripts/features");
  const { log } = await import("./lib/log");
  log.info("app.started", {
    version: process.env.APP_VERSION ?? "dev",
    features: startupReport(process.env),
  });
}
