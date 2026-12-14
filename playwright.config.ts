import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end smoke tests. They need the app running against a configured
 * Supabase project (npm run dev in another terminal), then: npm run test:e2e
 */
export default defineConfig({
  testDir: "tests/e2e",
  use: { baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000" },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
});
