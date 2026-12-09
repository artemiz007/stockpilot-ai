#!/usr/bin/env node
// READ-ONLY Paddle pre-flight. Creates, changes and deletes nothing.
//
// Answers, before any money moves:
//   1. Is the API key live and does it authenticate?
//   2. Is on-boarding business/identity verification complete?
//   3. Is a checkout domain approved (checkout will not open otherwise)?
//   4. Do the six price ids hard-coded in src/lib/paddle.ts exist and are active?
//   5. Is a webhook destination configured, and does it point at this app?
//   6. Are there stray 100%-off discounts or live subscriptions to be careful of?
//
// Setup: the key lives in .env as PADDLE_API_KEY (gitignored). PADDLE_API_KEY in
// the environment wins; .paddle-key is a fallback handoff file.
//   node scripts/paddle-check.mjs
//
// Never prints the key. Exit code 0 = every hard check passed.

import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => (existsSync(p) ? readFileSync(p, "utf8").trim() : "");

const envName = (process.env.PADDLE_ENV || read(resolve(root, ".paddle-env")) || "live").toLowerCase();
// .env is the normal home for the key; .paddle-key is a one-off handoff file.
const fromDotEnv = (name) => {
  const lines = read(resolve(root, ".env")).split(String.fromCharCode(10));
  const line = lines.find((l) => l.trim().startsWith(name + "="));
  return line ? line.slice(line.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "") : "";
};
const key = (process.env.PADDLE_API_KEY || read(resolve(root, ".paddle-key")) || fromDotEnv("PADDLE_API_KEY")).trim();
const base = envName === "live" ? "https://api.paddle.com" : "https://sandbox-api.paddle.com";

if (!key) {
  console.error(`No API key. Expected PADDLE_API_KEY in ${resolve(root, ".env")}, or in ${resolve(root, ".paddle-key")}, or in the environment.`);
  process.exit(1);
}
if (!/live|sdbx|sandbox|test/i.test(key.slice(0, 20))) {
  console.warn("Warning: the key does not look like a Paddle key (expected a pdl_live_/pdl_sdbx_ prefix).");
}

const problems = [];

async function api(path) {
  const res = await fetch(base + path, {
    headers: { Authorization: `Bearer ${key}`, "Paddle-Version": "1" },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* non-JSON body */
  }
  return { status: res.status, ok: res.ok, json, text };
}

function fail(message) {
  problems.push(message);
  console.log(`  FAIL  ${message}`);
}
function pass(message) {
  console.log(`  ok    ${message}`);
}
function warn(message) {
  console.log(`  warn  ${message}`);
}

/** Fetch every page of a list endpoint. */
async function listAll(path) {
  const out = [];
  let url = `${path}${path.includes("?") ? "&" : "?"}per_page=200`;
  for (let i = 0; i < 20; i++) {
    const r = await api(url);
    if (!r.ok) return { error: r };
    out.push(...(r.json?.data ?? []));
    const next = r.json?.meta?.pagination?.next;
    if (!r.json?.meta?.pagination?.has_more || !next) break;
    url = next.replace(/^https?:\/\/[^/]+/, "");
  }
  return { data: out };
}

async function main() {
  console.log(`Paddle pre-flight — environment: ${envName} (${base})\n`);

  /* ---------------------------------------------------------- 1. auth */
  console.log("1. API key and environment");
  const auth = await api("/products?per_page=1");
  if (auth.status === 401 || auth.status === 403) {
    fail(`key rejected (HTTP ${auth.status}) — wrong environment or revoked key`);
    console.log("\nStopping: nothing else can be checked without a working key.");
    process.exit(1);
  } else if (!auth.ok) {
    fail(`GET /products returned HTTP ${auth.status}`);
  } else {
    pass(`key authenticates against ${base}`);
  }

  /* --------------------------------------- 2. onboarding verification */
  console.log("\n2. Business and identity verification");
  // Paddle exposes verification state on the account/business object; the
  // documented /verifications endpoint is probed first and tolerated if absent.
  const verif = await api("/verifications?verification_type=onboarding");
  if (verif.ok) {
    const rows = verif.json?.data ?? [];
    const onboarding = rows.find((v) => v.verification_type === "onboarding") ?? rows[0];
    if (!onboarding) {
      warn("no onboarding verification record returned — confirm 'verified' status in the Paddle dashboard");
    } else if (onboarding.status === "completed") {
      pass(`onboarding verification: ${onboarding.status}`);
    } else {
      fail(`onboarding verification is "${onboarding.status}" — checkout will not open until it is completed`);
    }
  } else if (verif.status === 404) {
    warn("this API has no /verifications endpoint — onboarding must be confirmed in the dashboard (Home → verification banner)");
  } else {
    warn(`could not read verifications (HTTP ${verif.status}) — confirm in the dashboard`);
  }

  // A readable seller/business object is the secondary signal.
  const businesses = await api("/businesses?per_page=5");
  if (businesses.ok) {
    const rows = businesses.json?.data ?? [];
    if (rows.length === 0) warn("no business object returned for this key");
    for (const b of rows) {
      const state = b.status ?? b.verification_status ?? "unknown";
      console.log(`        business ${b.id} "${b.name ?? "?"}" status=${state}`);
    }
  } else {
    warn(`GET /businesses returned HTTP ${businesses.status} (key may lack that permission)`);
  }

  /* ------------------------------------------------- 3. checkout domains */
  console.log("\n3. Checkout domain approval");
  const domains = await api("/checkout-domains?per_page=50");
  if (!domains.ok) {
    fail(`could not list checkout domains (HTTP ${domains.status})`);
  } else {
    const rows = domains.json?.data ?? [];
    if (rows.length === 0) {
      fail("no checkout domains approved — checkout cannot open on stockpilotai.trade");
    }
    for (const d of rows) {
      const line = `${d.domain ?? d.url ?? d.id} status=${d.status}`;
      if (d.status === "approved") pass(line);
      else fail(`${line} (waiting on Paddle approval)`);
    }
    if (!rows.some((d) => String(d.domain ?? "").replace(/^https?:\/\//, "").startsWith("stockpilotai.trade"))) {
      warn("stockpilotai.trade is not in the list — checkout defaults to the Paddle-hosted page instead");
    }
  }

  /* ------------------------------------------------------ 4. live prices */
  console.log("\n4. Price ids hard-coded in src/lib/paddle.ts");
  const PRICE_IDS = {
    "starter:month": "pri_01m95pf8gqcagv1akmdpeqjsz2",
    "starter:year": "pri_01m95pf8rejdp0n4yymkppfbq1",
    "business:month": "pri_01m95pf8zw4whtwerffdmvkpf3",
    "business:year": "pri_01m95pf979x8s15e1zpyx3rxnn",
    "professional:month": "pri_01m95pf9enhz7p0txscfxkb5rh",
    "professional:year": "pri_01m95pf9p8egx6nqagy5d7kr7b",
  };
  for (const [label, id] of Object.entries(PRICE_IDS)) {
    const r = await api(`/prices/${encodeURIComponent(id)}`);
    if (!r.ok) {
      fail(`${label} ${id} -> HTTP ${r.status} (sandbox id in a live key, or deleted)`);
      continue;
    }
    const p = r.json?.data ?? {};
    const amount = p.unit_price ? `${(Number(p.unit_price.amount) / 100).toFixed(2)} ${p.unit_price.currency_code}` : "?";
    const cycle = p.billing_cycle ? `${p.billing_cycle.frequency} ${p.billing_cycle.interval}` : "?";
    if (p.status === "active") pass(`${label} ${amount} / ${cycle}`);
    else warn(`${label} ${id} status=${p.status} (not active)`);
  }

  /* --------------------------------------------------- 5. webhook target */
  console.log("\n5. Webhook destinations");
  const notif = await api("/notification-settings?per_page=50");
  if (!notif.ok) {
    warn(`could not list notification settings (HTTP ${notif.status})`);
  } else {
    const rows = notif.json?.data ?? [];
    if (rows.length === 0) {
      fail("no notification destination configured — webhooks will never reach the app");
    }
    for (const n of rows) {
      const url = n.destination ?? n.endpoint ?? "(no url)";
      const active = n.active !== false;
      const events = Array.isArray(n.subscribed_events) ? n.subscribed_events.length : 0;
      const line = `${url} active=${active} events=${events}`;
      if (!active) warn(line);
      else if (String(url).includes("/api/billing/paddle-webhook")) pass(line);
      else fail(`${line} — expected a destination ending in /api/billing/paddle-webhook`);
    }
  }

  /* ------------------------------------------- 6. existing live objects */
  console.log("\n6. Existing live billing objects (nothing is changed)");
  const discounts = await listAll("/discounts?status=active");
  if (discounts.error) {
    warn(`could not list discounts (HTTP ${discounts.error.status})`);
  } else {
    const full = discounts.data.filter((d) => d.amount_off || Number(d.amount_off_rate ?? 0) === 0);
    console.log(`        ${discounts.data.length} active discount(s), ${full.length} with amount_off`);
    for (const d of full) {
      console.log(`        discount ${d.code ?? d.id} type=${d.type} status=${d.status}`);
    }
  }

  const subs = await api("/subscriptions?per_page=10&status=active");
  if (!subs.ok) {
    warn(`could not list subscriptions (HTTP ${subs.status})`);
  } else {
    const rows = subs.json?.data ?? [];
    console.log(`        ${rows.length} active subscription(s) on the first page`);
    for (const s of rows) {
      console.log(`        sub ${s.id} status=${s.status} customer=${s.customer_id}`);
    }
  }

  const tx = await listAll("/transactions?per_page=50");
  if (tx.error) {
    warn(`could not list transactions (HTTP ${tx.error.status})`);
  } else {
    console.log(`        ${tx.data.length} transaction(s) exist in live`);
    for (const t of tx.data.slice(0, 5)) {
      console.log(`        txn ${t.id} status=${t.status} total=${t.details?.totals?.total ?? "?"}`);
    }
  }

  /* -------------------------------------------------------- verdict */
  console.log("\n" + "-".repeat(52));
  if (problems.length === 0) {
    console.log("All hard checks passed. Read-only test pre-flight is clear.");
  } else {
    console.log(`${problems.length} blocker(s):`);
    for (const p of problems) console.log(`  - ${p}`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("\nFAILED");
  console.error(err.message);
  process.exit(1);
});
