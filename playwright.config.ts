import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    browserName: "chromium",
  },
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      AUTH_SECRET: "playwright-test-secret-with-more-than-thirty-two-characters",
      NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3000",
      MONGODB_URI: "mongodb://127.0.0.1:27017/smart_restaurants",
      MONGODB_DB_NAME: "smart_restaurants",
    },
  },
});
