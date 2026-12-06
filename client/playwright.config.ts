import { defineConfig, devices } from "@playwright/test";

const CI = !!process.env.CI;
// E2E_PREVIEW=1 (npm run test:e2e:preview) tests the production build served by
// `vite preview` instead of the dev server. The build goes to node_modules/.tmp so
// it never overwrites client/dist.
const PREVIEW = !!process.env.E2E_PREVIEW;
const PREVIEW_DIR = "node_modules/.tmp/e2e-dist";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  // Must not contain the HTML report folder: Playwright clears it before each run.
  outputDir: "test-results",
  use: {
    baseURL: "http://localhost:5199",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    locale: "en-US",
    // Same zone as Vitest (vite.config.ts): a UTC machine would hide date bugs.
    timezoneId: "Europe/Helsinki",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
  ],
  // Only Vite (dev server, or the preview of a production build): every /api request is answered by page.route() (see e2e/fixtures.ts),
  // so json-server and the real db.json are never involved.
  webServer: {
    command: PREVIEW
      ? `npx vite build --outDir ${PREVIEW_DIR} --emptyOutDir && npx vite preview --outDir ${PREVIEW_DIR} --port 5199 --strictPort`
      : "npx vite --port 5199 --strictPort",
    url: "http://localhost:5199",
    // A dev server left on 5199 must not be mistaken for the production build.
    reuseExistingServer: !CI && !PREVIEW,
    timeout: 120_000,
  },
});
