// Remove the two leftover Paddle test objects, then verify both with the
// read-only key that is already in .env.
//
// Key for the writes: .paddle-write-key (gitignored), or PADDLE_WRITE_KEY.
// The key only needs discount.write and transaction.write.
//
// Prints no secrets. Exit 0 only when both checks pass.
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const envFile = readFileSync(resolve(root, ".env"), "utf8");
const fromEnv = (name) => {
  const line = envFile.split(/\r?\n/).find((l) => l.trim().startsWith(name + "="));
  if (!line) return "";
  return line.slice(line.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "");
};
const readKeyFile = (name) => (existsSync(resolve(root, name)) ? readFileSync(resolve(root, name), "utf8").trim() : "");

const envName = (process.env.PADDLE_ENV || fromEnv("PADDLE_ENV") || "live").toLowerCase();
const base = envName === "live" ? "https://api.paddle.com" : "https://sandbox-api.paddle.com";
const writeKey = (process.env.PADDLE_WRITE_KEY || readKeyFile(".paddle-write-key") || readKeyFile(".paddle-write-key.txt")).trim();
const readKey = (fromEnv("PADDLE_API_KEY") || readKeyFile(".paddle-key")).trim();

const DISCOUNT = "dsc_01m96q2gnv69dhy8h10xfyabg1"; // E2ELIVE100
const TXN = "txn_01m98fzbj1dtjae9qfeg7h6why"; // 59.00 draft

if (!writeKey) {
  console.error(`No write key. Save the new Paddle key in ${resolve(root, ".paddle-write-key")} or set PADDLE_WRITE_KEY.`);
  process.exit(2);
}
if (envName === "live" && /sdbx|sandbox|test/.test(writeKey.slice(0, 20))) {
  console.error("That is a sandbox key. The objects are in the live account, so make a live key.");
  process.exit(2);
}

async function api(key, method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      "Paddle-Version": "1",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, text };
}

const problems = [];
const brief = (r) => `HTTP ${r.status}` + (r.json?.error?.code ? ` (${r.json.error.code})` : "");

async function main() {
  console.log(`Paddle cleanup — ${envName} (${base})\n`);

  /* 1. archive the discount */
  console.log("1. Archive discount E2ELIVE100");
  const d = await api(writeKey, "PATCH", `/discounts/${DISCOUNT}`, { status: "archived" });
  if (d.status === 200 && d.json?.data?.status === "archived") {
    console.log("   done: Paddle says status=archived");
  } else if (d.status === 200) {
    console.log(`   returned "HTTP 200 but status=${d.json?.data?.status}"`);
    problems.push(`discount is "${d.json?.data?.status}", not archived`);
  } else {
    console.log(`   failed: ${brief(d)} ${String(d.json?.error?.detail ?? "").slice(0, 120)}`);
    problems.push(`discount archive rejected (${brief(d)})`);
  }

  /* 2. cancel the draft transaction (status only, nothing else) */
  console.log("\n2. Cancel the 59.00 draft transaction");
  const t = await api(writeKey, "PATCH", `/transactions/${TXN}`, { status: "canceled" });
  if (t.status === 200 && t.json?.data?.status === "canceled") {
    console.log("   done: Paddle says status=canceled");
  } else if (t.status === 200) {
    console.log(`   returned "HTTP 200 but status=${t.json?.data?.status}"`);
    problems.push(`transaction is "${t.json?.data?.status}", not canceled`);
  } else {
    console.log(`   failed: ${brief(t)} ${String(t.json?.error?.detail ?? "").slice(0, 120)}`);
    problems.push(`transaction cancel rejected (${brief(t)})`);
  }

  /* 3. independent check with the read-only key */
  console.log("\n3. Read-only check (separate key)");
  const check = async (label, path, expectField) => {
    const r = await api(readKey, "GET", path);
    const value = r.json?.data?.[expectField];
    const ok = r.status === 200 && value === "archived";
    console.log(`   ${label}: ${brief(r)} ${expectField}=${value ?? "?"}`);
    return { ok, value };
  };
  if (!readKey) {
    console.log("   skipped: no read-only key found");
  } else {
    const dc = await check("discount", `/discounts/${DISCOUNT}`, "status");
    if (!dc.ok) problems.push(`discount re-read shows "${dc.value}"`);
    const tr = await api(readKey, "GET", `/transactions/${TXN}`);
    const tv = tr.json?.data?.status;
    console.log(`   transaction: ${brief(tr)} status=${tv ?? "?"}`);
    if (tr.status !== 200 || tv !== "canceled") problems.push(`transaction re-read shows "${tv}"`);
  }

  /* 4. nothing else should be left active */
  console.log("\n4. Active discounts left on the account");
  const list = await api(readKey || writeKey, "GET", "/discounts?status=active&per_page=50");
  const rows = list.json?.data ?? [];
  console.log(`   ${brief(list)} count=${rows.length}`);
  for (const r of rows) console.log(`   ${r.code ?? r.id} amount=${r.amount} used=${r.times_used}`);

  console.log("\n" + "-".repeat(52));
  if (problems.length === 0) {
    console.log("Both objects are archived or canceled. Nothing left to do.");
  } else {
    console.log("Not clean yet:");
    for (const p of problems) console.log(`  - ${p}`);
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error("FAILED:", e.message);
  process.exit(1);
});
