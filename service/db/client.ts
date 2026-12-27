import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

let poolInstance: Pool | null = null;

export function getPool(connectionString = process.env.DATABASE_URL): Pool {
  if (!connectionString) {
    throw new Error("DATABASE_URL tanımlı değil.");
  }
  if (!poolInstance) {
    poolInstance = new Pool({
      connectionString,
      max: 20,
      idleTimeoutMillis: 30_000
    });
  }
  return poolInstance;
}

export function createDb(connectionString?: string) {
  return drizzle(getPool(connectionString), { schema });
}
