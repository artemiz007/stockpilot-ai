import fs from "node:fs/promises";
import path from "node:path";
import { connect, log } from "./db-connect";

async function main() {
  const reset = process.argv.includes("--reset");
  const db = await connect();
  log(`Connected to ${db.mode} database${reset ? " (reset requested)" : ""}`);

  if (reset) {
    if (db.mode === "external" && process.env.ALLOW_DESTRUCTIVE_RESET !== "true") {
      console.error("Refusing to drop an external database. Set ALLOW_DESTRUCTIVE_RESET=true to proceed.");
      await db.close();
      process.exit(1);
    }
    await db.exec("drop schema public cascade; create schema public;");
    log("Schema dropped and recreated");
  }

  const schema = await fs.readFile(path.join(process.cwd(), "db", "schema.sql"), "utf8");
  await db.exec(schema);
  log("Applied db/schema.sql");

  const seed = await fs.readFile(path.join(process.cwd(), "db", "seed.sql"), "utf8");
  await db.exec(seed);
  log("Applied db/seed.sql (plans, FAQ, platform settings)");

  const plans = await db.query("select code, monthly_price from plans order by sort_order");
  log(`Plans: ${plans.rows.map((p: any) => `${p.code} @ ${p.monthly_price}`).join(", ")}`);

  await db.close();
  log("Migration complete.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
