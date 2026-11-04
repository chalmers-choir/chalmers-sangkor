import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  // The first editorial slice intentionally has one shared concert fixture.
  workers: 1,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: process.env.BETTER_AUTH_URL ?? "http://127.0.0.1:3012",
    trace: "retain-on-failure",
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
      : {},
  },
  webServer: process.env.TEST_EXTERNAL_SERVER
    ? undefined
    : {
        command: "bun run start --hostname 127.0.0.1",
        env: { PORT: process.env.PORT ?? "3012" },
        url: process.env.BETTER_AUTH_URL ?? "http://127.0.0.1:3012",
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
