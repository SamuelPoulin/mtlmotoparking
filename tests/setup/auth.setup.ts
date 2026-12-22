import { test as setup } from "@playwright/test";
import type { TestHelpers } from "better-auth/plugins";

import {
  ADMIN_EMAIL,
  ADMIN_STORAGE_STATE,
  USER_EMAIL,
  USER_STORAGE_STATE,
  ensureAuthDirAndResetStates,
  testAuth,
} from "./auth-test-utils";

// beforeAll runs once per worker and would wipe the state another worker just saved.
setup.describe.configure({ mode: "serial" });

let testUtils: TestHelpers;

setup.beforeAll(async () => {
  await ensureAuthDirAndResetStates();

  const ctx = await testAuth.$context;
  testUtils = ctx.test;
});

async function createUser(attrs: Parameters<TestHelpers["createUser"]>[0]) {
  const user = testUtils.createUser(attrs);
  return testUtils.saveUser(user);
}

setup("create admin auth state", async ({ context }) => {
  const adminUser = await createUser({
    email: ADMIN_EMAIL,
    name: "E2E Admin",
    emailVerified: true,
    role: "admin",
  });

  const cookies = await testUtils.getCookies({
    userId: adminUser.id,
    domain: "localhost",
  });
  await context.addCookies(cookies);
  await context.storageState({ path: ADMIN_STORAGE_STATE });
});

setup("create user auth state", async ({ context }) => {
  const regularUser = await createUser({
    email: USER_EMAIL,
    name: "E2E User",
    emailVerified: true,
    role: "user",
  });

  const cookies = await testUtils.getCookies({
    userId: regularUser.id,
    domain: "localhost",
  });

  await context.addCookies(cookies);
  await context.storageState({ path: USER_STORAGE_STATE });
});
