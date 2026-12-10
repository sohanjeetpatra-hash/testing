import { Pool } from "pg";

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

pool.on("error", (err) => {
  // A background idle-client error should not crash the whole process.
  console.error("Unexpected Postgres pool error", err);
});
