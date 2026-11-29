import path from "node:path";

export type ScriptDb = {
  query: (text: string, params?: any[]) => Promise<{ rows: any[]; rowCount: number }>;
  exec: (text: string) => Promise<void>;
  close: () => Promise<void>;
  mode: "external" | "embedded";
};

export async function connect(): Promise<ScriptDb> {
  const url = process.env.DATABASE_URL?.trim();
  if (url) {
    const pg = await import("pg");
    const pool = new pg.Pool({
      connectionString: url,
      ssl: /supabase\.(co|com)/.test(url) || process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
    });
    return {
      mode: "external",
      async query(text, params = []) {
        const result = await pool.query(text, params);
        return { rows: result.rows, rowCount: result.rowCount ?? 0 };
      },
      async exec(text) {
        await pool.query(text);
      },
      async close() {
        await pool.end();
      },
    };
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const fs = await import("node:fs/promises");
  const dataDir = path.resolve(process.cwd(), process.env.PGLITE_PATH || "./.data/pg");
  await fs.mkdir(dataDir, { recursive: true });
  const client = await PGlite.create(dataDir);
  return {
    mode: "embedded",
    async query(text, params = []) {
      const result = await client.query(text, params);
      return { rows: result.rows as any[], rowCount: result.rows.length };
    },
    async exec(text) {
      await client.exec(text);
    },
    async close() {
      await client.close();
    },
  };
}

export function log(message: string) {
  console.log(message);
}
