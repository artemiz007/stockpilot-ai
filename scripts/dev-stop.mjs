/**
 * Stop the local dev server without corrupting the embedded database.
 *
 *   node scripts/dev-stop.mjs            # finds the server on 3000 or 9985
 *   DEV_STOP_PORT=3001 node scripts/dev-stop.mjs
 *
 * The server closes .data/pg and then exits, so the next start is clean.
 */
const ports = [...new Set([process.env.DEV_STOP_PORT, process.env.PORT, "3000", "9985"].filter(Boolean))];

for (const port of ports) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/dev/stop`, {
      method: "POST",
      headers: { "x-dev-stop": "1" },
    });
    if (res.ok) {
      console.log(`Dev server on port ${port} is stopping. The database was closed first.`);
      process.exit(0);
    }
  } catch {
    // Nothing listening on this port. Try the next one.
  }
}

console.error("No local dev server answered. Start it with `npm run dev`.");
process.exit(1);
