#!/usr/bin/env node
/**
 * Read-only database backup.
 *
 * Dumps every table in the `public` schema to a single timestamped JSON file
 * under backups/. Uses DATABASE_URL from the environment, or from .env.backup
 * (the scheduled task) or .env when it is not already exported.
 *
 * Usage:
 *   node scripts/backup-db.mjs
 *
 * Notes:
 * - SELECT only. Nothing is written to the database.
 * - backups/ is gitignored: the dump contains customer data.
 * - Nothing here prints a connection string or row contents.
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;

  // .env.backup is the private file the scheduled task uses. .env is the fallback.
  const candidates = [".env.backup", ".env"]
    .map((name) => path.join(process.cwd(), name))
    .filter((p) => existsSync(p));

  if (candidates.length === 0) {
    throw new Error("DATABASE_URL is not set and neither .env.backup nor .env exists");
  }

  for (const envPath of candidates) {
    for (const raw of readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      if (key !== "DATABASE_URL") continue;
      let value = line.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      return value;
    }
  }
  throw new Error("DATABASE_URL not found in .env.backup or .env");
}

const TS = new Date().toISOString().replace(/[:.]/g, "-");

async function main() {
  const client = new Client({
    connectionString: loadDatabaseUrl(),
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();

  try {
    const { rows: tables } = await client.query(
      `select tablename from pg_tables where schemaname = 'public' order by tablename`
    );

    const dump = { takenAt: new Date().toISOString(), schema: "public", tables: {} };
    let totalRows = 0;

    for (const { tablename } of tables) {
      // Identifier comes from pg_tables, never from user input.
      const { rows } = await client.query(
        `select * from "${tablename.replace(/"/g, '""')}"`
      );
      dump.tables[tablename] = rows;
      totalRows += rows.length;
      console.log(`  ${tablename}: ${rows.length} row(s)`);
    }

    const outDir = path.join(process.cwd(), "backups");
    mkdirSync(outDir, { recursive: true });
    const outFile = path.join(outDir, `backup-${TS}.json`);
    writeFileSync(outFile, JSON.stringify(dump, null, 2));

    console.log(
      `\nWrote ${tables.length} table(s), ${totalRows} row(s) to ${path.relative(
        process.cwd(),
        outFile
      )}`
    );
    console.log("This file contains customer data: keep it private, do not commit it.");
  } finally {
    // Do not wait for the close handshake: the pooler can leave the socket open
    // and then the scheduled run never ends. The dump is already on disk.
    client.end().catch(() => {});
  }
}

// Exit explicitly: the database socket can stay open after the dump is written, and
// the scheduled task must see the run finish.
main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Backup failed:", err.message);
    process.exit(1);
  });
