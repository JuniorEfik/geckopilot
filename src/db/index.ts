import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/lib/runtime-env";
import * as schema from "./schema";

const globalForDatabase = globalThis as unknown as { sql?: postgres.Sql; db?: PostgresJsDatabase<typeof schema> };

export const sql = globalForDatabase.sql ?? postgres(env.DATABASE_URL, {
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
  prepare: false
});

export const db: PostgresJsDatabase<typeof schema> = globalForDatabase.db ?? drizzle(sql, { schema });

if (env.NODE_ENV !== "production") {
  globalForDatabase.sql = sql;
  globalForDatabase.db = db;
}

export { schema };
