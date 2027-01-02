import { defineConfig } from "@playwright/test";
// End-to-end checks of every show page against the real data files. Run: npm run test:e2e
// Locally, set PW_CHANNEL=chrome to use an installed Chrome instead of Playwright's Chromium.
export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: { baseURL: "http://localhost:4173", ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}), timezoneId: "America/New_York" },
  webServer: { command: "node e2e/serve.mjs", url: "http://localhost:4173/index.html", reuseExistingServer: !process.env.CI },
});
