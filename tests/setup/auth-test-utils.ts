import { mkdir, rm } from "node:fs/promises";

import { betterAuth } from "better-auth";
import { testUtils } from "better-auth/plugins";

import { authOptions } from "@/src/lib/auth";

export const testAuth = betterAuth({
  ...authOptions,
  plugins: [...authOptions.plugins, testUtils()],
});

export const AUTH_DIR = "tests/.auth";
export const ADMIN_STORAGE_STATE = `${AUTH_DIR}/admin.json`;
export const USER_STORAGE_STATE = `${AUTH_DIR}/user.json`;

export const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL as string;
export const USER_EMAIL = process.env.E2E_USER_EMAIL as string;

export async function ensureAuthDirAndResetStates() {
  await mkdir(AUTH_DIR, { recursive: true });
  await rm(ADMIN_STORAGE_STATE, { force: true });
  await rm(USER_STORAGE_STATE, { force: true });
}
