import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Dates in the UI depend on the time zone, and a UTC machine hides date bugs
// (e.g. a date-only string shifting by a day). Pin a zone east of UTC for the
// tests; Playwright pins the same zone in playwright.config.ts.
if (process.env.VITEST) process.env.TZ = "Europe/Helsinki";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:5001",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: "./src/setupTests.ts",
    // e2e/*.spec.ts belong to Playwright and must not be collected by Vitest.
    include: ["src/**/*.test.{ts,tsx}"],
    exclude: ["node_modules", "e2e/**"],
    // Relative /api URLs are resolved against this by MSW's interceptors.
    environmentOptions: { jsdom: { url: "http://localhost:3000/" } },
    reporters: ["default", ["html", { outputDir: "./reports/vitest" }]],
    coverage: {
      provider: "v8",
      // Required: without include, files no test imports are silently left out.
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/test/**",
        "src/setupTests.ts",
        "src/index.tsx",
      ],
      reporter: ["text", "html", "json-summary"],
      reportsDirectory: "./coverage",
      thresholds: { lines: 90, statements: 90, functions: 85, branches: 80 },
    },
  },
});
