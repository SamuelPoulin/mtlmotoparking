import { defineConfig } from "@playwright/test";

import { loadEnvConfig } from "@next/env";
const projectDir = process.cwd();
loadEnvConfig(projectDir);

const port = Number(process.env.PORT ?? 3000);
const dbPort = port + 1;
const baseURL = `http://localhost:${port}`;

// Tests always run against a throwaway in-memory PGlite database.
process.env.DATABASE_URL = `postgresql://postgres:postgres@127.0.0.1:${dbPort}/postgres`;

// Tests never report to a real PostHog project. *.localhost resolves to loopback.
process.env.NEXT_PUBLIC_POSTHOG_KEY = "test";
process.env.NEXT_PUBLIC_POSTHOG_HOST = "http://posthog.localhost";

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
    baseURL,
  },

  projects: [
    {
      name: "setup",
      testDir: "tests/setup",
      testMatch: /.*\.setup\.ts/,
    },
    {
      name: "admin",
      testDir: "tests/admin",
      use: { storageState: "tests/.auth/admin.json" },
      dependencies: ["setup"],
    },
    {
      name: "user",
      testDir: "tests/user",
      use: { storageState: "tests/.auth/user.json" },
      dependencies: ["setup"],
    },
    {
      name: "guest",
      testDir: "tests/guest",
    },
    {
      name: "unit",
      testDir: "tests/unit",
    },
    {
      // The sync deletes signs it didn't just fetch, including ones seeded by other tests.
      name: "sync",
      testDir: "tests/sync",
      fullyParallel: false,
      dependencies: ["admin", "user", "guest"],
    },
  ],

  webServer: [
    {
      command: `bun x pglite-server --port=${dbPort} --max-connections=20`,
      port: dbPort,
    },
    {
      command: `bun run db:migrate && bun x next dev --port ${port}`,
      url: baseURL,
    },
  ],
});
