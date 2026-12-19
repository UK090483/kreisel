import { defineConfig, devices } from "@playwright/test";

// own port: a `next dev` on 3000 may belong to another project or read another dataset
const port = Number(process.env.PLAYWRIGHT_PORT || 3100);
const baseURL = process.env.PLAYWRIGHT_BASE_URL || `http://localhost:${port}`;
// lets CI through Vercel's Deployment Protection on preview URLs
const bypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

// eslint-disable-next-line import/no-unused-modules
export default defineConfig({
  testDir: "./playwright",
  // tests share one test member document
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    ...(bypassSecret && {
      extraHTTPHeaders: {
        "x-vercel-protection-bypass": bypassSecret,
        "x-vercel-set-bypass-cookie": "true",
      },
    }),
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: `pnpm dev -p ${port}`,
        url: baseURL,
        // a foreign server would not see the test member, so never reuse one
        reuseExistingServer: false,
        timeout: 120_000,
      },
});
