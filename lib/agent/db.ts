import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

export type QueryResultRow = Record<string, unknown>;

function databaseUrl(): string {
  return process.env.DATABASE_URL?.trim() ?? "";
}

function publishedApp(): boolean {
  return (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
}

function pgPool(url: string): pg.Pool {
  const disableSsl = /sslmode=disable/i.test(url);
  const requireSsl =
    publishedApp() || /sslmode=(require|verify-ca|verify-full)/i.test(url);
  return new pg.Pool({
    connectionString: url,
    max: 5,
    ssl: !disableSsl && requireSsl ? { rejectUnauthorized: false } : undefined,
  });
}

type Cache = {
  dbPool?: pg.Pool;
  dbLocal?: Promise<PGlite>;
  migrated?: Promise<void>;
};

const cache = globalThis as unknown as Cache;

export function databaseMode(): "postgres" | "pglite" | "unconfigured" {
  if (databaseUrl() !== "") return "postgres";
  const building =
    process.env.npm_lifecycle_event === "build" ||
    process.env.NEXT_PHASE === "phase-production-build";
  if ((publishedApp() || process.env.NODE_ENV === "production") && !building) {
    return "unconfigured";
  }
  return "pglite";
}

export async function sql<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  await ensureMigrated();
  return query<T>(text, params);
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const url = databaseUrl();
  if (url !== "") {
    cache.dbPool ??= pgPool(url);
    return (await cache.dbPool.query(text, params)).rows as T[];
  }

  const building =
    process.env.npm_lifecycle_event === "build" ||
    process.env.NEXT_PHASE === "phase-production-build";
  if ((publishedApp() || process.env.NODE_ENV === "production") && !building) {
    throw new Error(
      "DATABASE_URL is not set. Configure PostgreSQL (Supabase or another Postgres host) before running the Marketing Agent in production.",
    );
  }

  cache.dbLocal ??= startLocal().catch((error: unknown) => {
    cache.dbLocal = undefined;
    throw error;
  });
  return (await (await cache.dbLocal).query<T>(text, params)).rows;
}

async function ensureMigrated(): Promise<void> {
  cache.migrated ??= migrate().catch((error: unknown) => {
    cache.migrated = undefined;
    throw error;
  });
  await cache.migrated;
}

async function migrate(): Promise<void> {
  const files = (await readdir(path.join(process.cwd(), "migrations")).catch(() => []))
    .filter((file) => file.endsWith(".sql"))
    .sort();

  await query(
    "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
  );
  const done = new Set(
    (await query<{ name: string }>("select name from schema_migrations")).map((row) => row.name),
  );

  for (const file of files) {
    if (done.has(file)) continue;
    const migration = await readFile(path.join(process.cwd(), "migrations", file), "utf8");
    const url = databaseUrl();
    if (url !== "") {
      cache.dbPool ??= pgPool(url);
      const client = await cache.dbPool.connect();
      try {
        await client.query("begin");
        await client.query(migration);
        await client.query("insert into schema_migrations (name) values ($1)", [file]);
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw error;
      } finally {
        client.release();
      }
    } else {
      const db = await (cache.dbLocal ?? startLocal());
      cache.dbLocal ??= Promise.resolve(db);
      await db.transaction(async (tx) => {
        await tx.exec(migration);
        await tx.query("insert into schema_migrations (name) values ($1)", [file]);
      });
    }
  }
}

async function startLocal(): Promise<PGlite> {
  const db = new PGlite(process.env.NODE_ENV === "production" ? undefined : ".pglite");
  try {
    await db.exec(
      "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
    );
    const done = new Set(
      (await db.query<{ name: string }>("select name from schema_migrations")).rows.map((row) => row.name),
    );
    const files = (await readdir(path.join(process.cwd(), "migrations")).catch(() => []))
      .filter((file) => file.endsWith(".sql"))
      .sort();
    for (const file of files.filter((name) => !done.has(name))) {
      const migration = await readFile(path.join(process.cwd(), "migrations", file), "utf8");
      await db.transaction(async (tx) => {
        await tx.exec(migration);
        await tx.query("insert into schema_migrations (name) values ($1)", [file]);
      });
    }
    return db;
  } catch (error) {
    await db.close().catch(() => undefined);
    throw error;
  }
}
