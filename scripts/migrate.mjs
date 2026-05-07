// Apply a SQL migration file to DATABASE_URL.
// Usage: node --env-file=.env.local scripts/migrate.mjs migrations/0001_init.sql

import { readFileSync } from "node:fs";
import { Client } from "pg";

const sqlPath = process.argv[2];
if (!sqlPath) {
  console.error("Usage: node --env-file=.env.local scripts/migrate.mjs <sql-file>");
  process.exit(1);
}

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Did you pass --env-file=.env.local?");
  process.exit(1);
}

const sql = readFileSync(sqlPath, "utf8");
const client = new Client({ connectionString: process.env.DATABASE_URL });

try {
  await client.connect();
  await client.query(sql);
  console.log(`✓ Applied ${sqlPath}`);

  const { rows } = await client.query(
    `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' ORDER BY table_name;`
  );
  console.log("\nTables in public schema:");
  for (const r of rows) console.log(`  • ${r.table_name}`);
} catch (err) {
  console.error("✗ Migration failed:", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
