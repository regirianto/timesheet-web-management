import postgres from "postgres";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  __pgSql?: ReturnType<typeof postgres>;
  __drizzleDb?: PostgresJsDatabase<typeof schema>;
};

export function getDb(): PostgresJsDatabase<typeof schema> {
  if (globalForDb.__drizzleDb) {
    return globalForDb.__drizzleDb;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL wajib diisi sebelum mengakses database");
  }

  const client =
    globalForDb.__pgSql ??
    postgres(databaseUrl, {
      max: 10,
      idle_timeout: 20,
      connect_timeout: 10,
    });

  if (process.env.NODE_ENV !== "production") {
    globalForDb.__pgSql = client;
  }

  const db = drizzle(client, { schema });
  globalForDb.__drizzleDb = db;
  return db;
}

export function getSqlClient(): ReturnType<typeof postgres> {
  if (!globalForDb.__pgSql) {
    getDb();
  }
  return globalForDb.__pgSql!;
}
