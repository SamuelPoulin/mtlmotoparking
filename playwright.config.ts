import { defineConfig } from "@playwright/test";

import { loadEnvConfig } from "@next/env";
const projectDir = process.cwd();
loadEnvConfig(projectDir);

export default defineConfig({
  testDir: "./tests",
  outputDir: "./tests/test-results",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    ["list"],
    ["github"],
    ["html", { outputFolder: "tests/playwright-report" }],
  ],
  use: {
    trace: "on-first-retry",
    baseURL: "http://localhost:3000",
  },

  projects: [
    {
      name: "guest",
      testDir: "tests/guest",
    },
    {
      name: "unit",
      testDir: "tests/unit",
    },
  ],

  webServer: {
    command: "bun run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
  },
});
