import { Pool } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __litmusDbPool: Pool | undefined;
}

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set. Add it to .env.local.");
}

// Reuse the same Pool across hot-reloads in dev so we don't leak connections.
export const db =
  globalThis.__litmusDbPool ??
  new Pool({ connectionString: process.env.DATABASE_URL });

if (process.env.NODE_ENV !== "production") {
  globalThis.__litmusDbPool = db;
}
