import { defineConfig } from "@playwright/test";

import { loadEnvConfig } from "@next/env";
const projectDir = process.cwd();
loadEnvConfig(projectDir);

const port = Number(process.env.PORT ?? 3000);
const dbPort = port + 1;
const cloudinaryPort = port + 2;
const baseURL = `http://localhost:${port}`;

// Tests always run against a throwaway in-memory PGlite database.
process.env.DATABASE_URL = `postgresql://postgres:postgres@127.0.0.1:${dbPort}/postgres`;

// Same for Cloudinary: the SDK talks to a local fake, whatever .env.local holds.
Object.assign(process.env, {
  CLOUDINARY_URL: `cloudinary://test:test@test?upload_prefix=http://localhost:${cloudinaryPort}`,
  NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: "test",
  NEXT_PUBLIC_CLOUDINARY_API_KEY: "test",
  CLOUDINARY_API_SECRET: "test",
  FAKE_CLOUDINARY_PORT: String(cloudinaryPort),
});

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
  ],

  webServer: [
    {
      command: `bun x pglite-server --port=${dbPort} --max-connections=20`,
      port: dbPort,
    },
    {
      command: "bun tests/setup/fake-cloudinary.ts",
      port: cloudinaryPort,
    },
    {
      command: `bun run db:migrate && bun x next dev --port ${port}`,
      url: baseURL,
    },
  ],
});
