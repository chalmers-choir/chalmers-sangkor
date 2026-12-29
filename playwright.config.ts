import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  // Specs share one seeded database and its publication units.
  workers: 1,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: process.env.APP_ORIGIN ?? "http://127.0.0.1:3012",
    // Filming every test for the film strip takes long. Snapshots show the page too.
    trace: { mode: "retain-on-failure", screenshots: false },
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
      : {},
  },
  webServer: process.env.TEST_EXTERNAL_SERVER
    ? undefined
    : {
        command: "bun run start --hostname 127.0.0.1",
        env: {
          NODE_ENV: "production",
          CHOIR_DISPOSABLE_RUNTIME: "true",
          ENVIRONMENT: process.env.ENVIRONMENT ?? "development",
          APP_ORIGIN: process.env.APP_ORIGIN ?? "http://127.0.0.1:3012",
          PORT: process.env.PORT ?? "3012",
        },
        url: process.env.APP_ORIGIN ?? "http://127.0.0.1:3012",
        reuseExistingServer: false,
      },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 1000 } } },
    {
      name: "mobile",
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});
