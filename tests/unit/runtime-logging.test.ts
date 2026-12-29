import { expect, test } from "bun:test";

test("logging uses validated public runtime after startup and can log before validation", () => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      "-e",
      `
    import { log, initializeLogging } from "./src/lib/log";
    import { websiteRuntime } from "./src/lib/runtime-settings";
    log.info("bootstrap");
    initializeLogging(websiteRuntime({
      NODE_ENV: "production", ENVIRONMENT: "development",
      APP_ORIGIN: "https://dev.chalmerssangkor.se", APP_VERSION: "image-123",
    }).public);
    log.info("started");
  `,
    ],
    {
      env: {
        ...process.env,
        LOG_LEVEL: "info",
        ENVIRONMENT: "invalid",
        APP_VERSION: "bootstrap",
      },
      stdout: "pipe",
      stderr: "pipe",
    },
  );
  expect(result.exitCode).toBe(0);
  const [bootstrap, started] = result.stdout
    .toString()
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  expect(bootstrap).toMatchObject({
    service: "chalmers-sangkor",
    msg: "bootstrap",
  });
  expect(started).toMatchObject({
    service: "chalmers-sangkor",
    environment: "development",
    version: "image-123",
    msg: "started",
  });
  expect(started).not.toHaveProperty("origin");
});
