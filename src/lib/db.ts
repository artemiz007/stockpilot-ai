/**
 * Database access layer (server-only by construction — imported by server components,
 * route handlers, server actions and maintenance scripts; never by client components).
 *
 * - Local development / preview: embedded Postgres (@electric-sql/pglite) persisted in .data/pg.
 * - Production: set DATABASE_URL (Supabase connection string) and the node-postgres pool is used.
 *
 * Both speak the same SQL, so the schema in db/schema.sql is the single source of truth.
 */

import { setDatabaseCloser } from "./db-shutdown";

type Row = Record<string, any>;

export interface QueryResult<T = Row> {
  rows: T[];
  rowCount: number;
}

export interface Db {
  query<T = Row>(sql: string, params?: any[]): Promise<QueryResult<T>>;
  /** Multi-statement execution (DDL, seeds). PGlite rejects multi-statement prepared queries. */
  exec(sql: string): Promise<void>;
  /** Release the connection or close the embedded database cleanly. */
  close?(): Promise<void>;
}

let instance: Promise<Db> | null = null;

/** Say what to do when the embedded database cannot be opened. */
function embeddedDatabaseHelp(dataDir: string, detail: string): string {
  return [
    `The embedded database in ${dataDir} cannot be opened.`,
    "",
    "Likely causes: the dev server was force-killed while the database was writing,",
    "or another dev server is still using the same folder.",
    "",
    "How to recover:",
    "  1. Stop any other dev server with `npm run dev:stop`.",
    "  2. Run `npm run db:recover`. It moves the folder aside and the next start",
    "     creates a new, empty database.",
    "  3. Or restore a backup of .data/pg.",
    "",
    "The remote database (DATABASE_URL) is not affected.",
    "",
    `Original error: ${detail}`,
  ].join("\n");
}

async function createPglite(): Promise<Db> {
  // Loaded through an opaque expression so no bundler can pull PGlite (a WASM
  // Postgres for local development) into a server build. Production uses
  // DATABASE_URL, so this code never runs there.
  const loadModule = new Function("name", "return import(name)") as (
    name: string
  ) => Promise<typeof import("@electric-sql/pglite")>;
  const { PGlite } = await loadModule("@electric-sql/pglite");
  const fs = await import("node:fs/promises");
  const nodePath = await import("node:path");
  // turbopackIgnore stops the build tracing the whole project from this runtime path.
  const dataDir = nodePath.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.PGLITE_PATH || "./.data/pg");
  await fs.mkdir(dataDir, { recursive: true });

  // An empty folder is a new database. A folder with files but no PG_VERSION was
  // left half-written, and opening it would only produce a raw WASM abort.
  const entries = await fs.readdir(dataDir);
  if (entries.length > 0) {
    const initialized = await fs.access(nodePath.join(dataDir, "PG_VERSION")).then(() => true, () => false);
    if (!initialized) {
      throw new Error(embeddedDatabaseHelp(dataDir, "the folder has files but no PG_VERSION"));
    }
  }

  let client;
  try {
    client = await PGlite.create(dataDir);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(embeddedDatabaseHelp(dataDir, detail));
  }
  return {
    async query<T = Row>(sql: string, params: any[] = []) {
      const res = await client.query<T>(sql, params);
      return { rows: res.rows as T[], rowCount: res.rows.length };
    },
    async exec(sql: string) {
      await client.exec(sql);
    },
    async close() {
      await client.close();
    },
  };
}

async function createPg(url: string): Promise<Db> {
  const { Pool } = await import("pg");
  const isSupabase = /supabase\.(co|com)/.test(url);
  const pool = new Pool({
    connectionString: url,
    max: Number(process.env.DATABASE_POOL_MAX || 10),
    ssl: isSupabase || process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
  });
  return {
    async query<T = Row>(sql: string, params: any[] = []) {
      const res = await pool.query(sql, params);
      return { rows: res.rows as T[], rowCount: res.rowCount ?? 0 };
    },
    async exec(sql: string) {
      await pool.query(sql);
    },
    async close() {
      await pool.end();
    },
  };
}

function baseDb(): Promise<Db> {
  if (!instance) {
    const url = process.env.DATABASE_URL?.trim();
    instance = url ? createPg(url) : createPglite();
  }
  return instance;
}

/** Query helper: returns rows only. */
export async function sql<T = Row>(text: string, params: any[] = []): Promise<T[]> {
  await ensureSchema();
  const db = await baseDb();
  const res = await db.query<T>(text, params);
  return res.rows;
}

/** Query helper: returns the first row or null. */
export async function sqlOne<T = Row>(text: string, params: any[] = []): Promise<T | null> {
  const rows = await sql<T>(text, params);
  return rows[0] ?? null;
}

/** Query helper: execute and return affected count. */
export async function execute(text: string, params: any[] = []): Promise<number> {
  await ensureSchema();
  const db = await baseDb();
  const res = await db.query(text, params);
  return res.rowCount;
}

/** Run a function inside a database transaction with row-level guarantees. */
export async function transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
  await ensureSchema();
  const db = await baseDb();
  await db.query("begin");
  try {
    const result = await fn(db);
    await db.query("commit");
    return result;
  } catch (error) {
    try {
      await db.query("rollback");
    } catch {
      /* already rolled back */
    }
    throw error;
  }
}

/**
 * Close the database and let the next call open a fresh connection.
 * The embedded database writes its files while it runs, so this is the safe way
 * to stop the process: a hard kill can leave .data/pg unusable.
 */
export async function closeDb(): Promise<void> {
  const current = instance;
  instance = null;
  schemaReady = null;
  if (!current) return;
  try {
    const db = await current;
    await db.close?.();
  } catch {
    // Already closed, or the process is going away anyway.
  }
}

// Let the shutdown handlers close the database without importing this module
// into the Edge runtime.
setDatabaseCloser(closeDb);

let schemaReady: Promise<void> | null = null;

/**
 * Local PGlite needs its schema on first use. A production database is migrated
 * explicitly (`bun run db:migrate`) so serverless runtimes never depend on
 * reading db/*.sql from disk. SCHEMA_BOOTSTRAP overrides either default.
 */
function shouldBootstrapSchema(): boolean {
  if (process.env.SCHEMA_BOOTSTRAP === "true") return true;
  if (process.env.SCHEMA_BOOTSTRAP === "false") return false;
  return !process.env.DATABASE_URL?.trim();
}

/** Apply db/schema.sql once per process (idempotent) for local/embedded databases. */
export async function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      if (!shouldBootstrapSchema()) return;
      const fs = await import("node:fs/promises");
      const path = await import("node:path");
      const db = await baseDb();
      const schemaFile = path.join(process.cwd(), "db", "schema.sql");
      const seedFile = path.join(process.cwd(), "db", "seed.sql");
      const ddl = await fs.readFile(schemaFile, "utf8");
      await db.exec(ddl);
      try {
        await db.exec(await fs.readFile(seedFile, "utf8"));
      } catch (error) {
        console.error("seed skipped", error);
      }
    })().catch((error) => {
      // Do not cache a failure: the next request should try the migration again.
      schemaReady = null;
      throw error;
    });
  }
  return schemaReady;
}

export type DbRow = Row;
