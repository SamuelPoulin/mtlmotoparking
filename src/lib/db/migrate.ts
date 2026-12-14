import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { migrate } from "drizzle-orm/neon-serverless/migrator";

// The neon-http migrator isn't transactional.
const pool = new Pool({ connectionString: process.env.NEON_CONNECTION_STRING });

await migrate(drizzle(pool), {
  migrationsFolder: "src/lib/db/migrations",
});
await pool.end();

console.log("Database migrations are up to date");
