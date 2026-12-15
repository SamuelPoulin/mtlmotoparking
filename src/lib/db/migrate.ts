import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

const db = drizzle(process.env.NEON_CONNECTION_STRING!);

await migrate(db, { migrationsFolder: "src/lib/db/migrations" });
await db.$client.end();

console.log("Database migrations are up to date");
