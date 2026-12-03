import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  outputDir: ".artifacts/playwright",
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://127.0.0.1:3210",
    trace: "retain-on-failure",
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROME_PATH }
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"], defaultBrowserType: "chromium" } }
  ],
  webServer: [
    {
      command: "npm run start -- --hostname 127.0.0.1 --port 3210",
      url: "http://127.0.0.1:3210/api/catalog/rackets",
      timeout: 60_000,
      env: {
        DATABASE_URL: "file:./dev.db",
        SITE_URL: "http://127.0.0.1:3210",
        ADMIN_USERNAME: "release-check",
        ADMIN_PASSWORD: "local-smoke-test-only",
        ANALYTICS_ENABLED: "false"
      }
    },
    {
      command: "node scripts/preview-pages.mjs",
      url: "http://127.0.0.1:3211/padelcompare-cis/",
      timeout: 30_000
    }
  ]
});
