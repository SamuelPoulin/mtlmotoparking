import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { migrate } from "drizzle-orm/neon-serverless/migrator";

// neon-http can't run migrations in a transaction, so this uses the WebSocket driver.
const pool = new Pool({ connectionString: process.env.NEON_CONNECTION_STRING });

await migrate(drizzle(pool), {
  migrationsFolder: "src/lib/db/migrations",
});
await pool.end();

console.log("Database migrations are up to date");
