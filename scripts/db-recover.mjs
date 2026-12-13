/**
 * Move an unusable embedded database aside, so the next start creates a new one.
 *
 *   npm run db:recover
 *   PGLITE_PATH=./.data/other npm run db:recover
 *
 * The old folder is kept as `<folder>-broken-<timestamp>`; nothing is deleted.
 */
import fs from "node:fs";
import path from "node:path";

const dir = path.resolve(process.cwd(), process.env.PGLITE_PATH || "./.data/pg");

if (!fs.existsSync(dir)) {
  console.log(`No embedded database at ${dir}. Start the app and it will create one.`);
  process.exit(0);
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const target = `${dir}-broken-${stamp}`;

try {
  fs.renameSync(dir, target);
  console.log(`Moved ${dir}`);
  console.log(`   to ${target}`);
  console.log("The next start creates a new, empty database. The old folder is kept.");
  console.log("Your remote database (DATABASE_URL) is not affected.");
} catch (error) {
  console.error(`Could not move ${dir}.`);
  console.error("Stop the dev server first with `npm run dev:stop`, then run this again.");
  console.error(String(error?.message ?? error));
  process.exit(1);
}
