import { betterAuth, type BetterAuthOptions } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { admin } from "better-auth/plugins";

import { deleteUserPhotos } from "@/src/lib/api/cloudinary";
import { db } from "@/src/lib/db/drizzle";
import * as schema from "@/src/lib/db/schema";

export const authOptions = {
  baseURL: process.env.BETTER_AUTH_URL,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  plugins: [admin()],
  // Accounts are OAuth-only, so there is no password to re-confirm on an old session.
  session: { freshAge: 0 },
  user: {
    deleteUser: {
      enabled: true,
      beforeDelete: ({ id }) => deleteUserPhotos(id),
    },
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
    },
    facebook: {
      clientId: process.env.FACEBOOK_CLIENT_ID as string,
      clientSecret: process.env.FACEBOOK_CLIENT_SECRET as string,
    },
  },
} satisfies BetterAuthOptions;

export const auth = betterAuth(authOptions);
