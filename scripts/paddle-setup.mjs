#!/usr/bin/env node
// Creates StockPilot AI prices in Paddle via the API, on the existing
// "Stockpilot AI" product (pro_01m8wxenkcbrn3909kp5pcnm0m).
//
// Setup:
//   echo 'pdl_live_apikey_...' > .paddle-key      (never commit)
//   echo 'live' > .paddle-env                     (or 'sandbox')
//
// Usage:
//   node scripts/paddle-setup.mjs              # dry run: prints the catalog
//   node scripts/paddle-setup.mjs --execute    # creates anything missing
//
// Safe to re-run: prices are matched by billing cycle + amount.

import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const EXECUTE = process.argv.includes("--execute");

const read = (p) => (existsSync(p) ? readFileSync(p, "utf8").trim() : "");

const envName = (process.env.PADDLE_ENV || read(resolve(root, ".paddle-env")) || "sandbox").toLowerCase();
const key = process.env.PADDLE_API_KEY || read(resolve(root, ".paddle-key"));
const base = envName === "live" ? "https://api.paddle.com" : "https://sandbox-api.paddle.com";

const CURRENCY = "USD";
const PRODUCT_ID = "pro_01m8wxenkcbrn3909kp5pcnm0m";
const PRICES_FILE = resolve(root, ".paddle-prices.json");

// Amounts are strings in the lowest denomination: "1500" = 15.00 USD.
const PRICES = [
  { plan: "starter", cycle: "monthly", amount: "1500", name: "Starter - Monthly", description: "starter-monthly" },
  { plan: "starter", cycle: "annual", amount: "15000", name: "Starter - Annual", description: "starter-annual" },
  { plan: "business", cycle: "monthly", amount: "2900", name: "Business - Monthly", description: "business-monthly" },
  { plan: "business", cycle: "annual", amount: "29000", name: "Business - Annual", description: "business-annual" },
  { plan: "professional", cycle: "monthly", amount: "5900", name: "Professional - Monthly", description: "professional-monthly" },
  { plan: "professional", cycle: "annual", amount: "59000", name: "Professional - Annual", description: "professional-annual" },
];

const CYCLES = {
  monthly: { interval: "month", frequency: 1 },
  annual: { interval: "year", frequency: 1 },
};

const money = (cents) => (Number(cents) / 100).toFixed(2);

async function api(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "Paddle-Version": "1",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* non-JSON error body */
  }
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}\n${text.slice(0, 700)}`);
  return json;
}

async function listAll(path) {
  const out = [];
  let url = `${path}${path.includes("?") ? "&" : "?"}per_page=200`;
  for (let i = 0; i < 20; i++) {
    const json = await api("GET", url);
    out.push(...(json.data ?? []));
    const next = json.meta?.pagination?.next;
    if (!json.meta?.pagination?.has_more || !next) break;
    url = next.replace(/^https?:\/\/[^/]+/, "");
  }
  return out;
}

async function main() {
  console.log(`Paddle environment: ${envName} (${base})`);
  console.log(`Product: ${PRODUCT_ID}\n`);

  if (!EXECUTE) {
    console.log("DRY RUN — nothing will be created.\n");
    for (const p of PRICES) {
      console.log(`${p.name.padEnd(24)} ${money(p.amount).padStart(7)} ${CURRENCY}  (${p.cycle})`);
    }
    console.log("\nRun with --execute to create these in Paddle.");
    return;
  }

  if (!key) {
    console.error("Missing API key. Save it to .paddle-key in the project root, then re-run.");
    process.exit(1);
  }

  const existing = await listAll(`/prices?product_id=${encodeURIComponent(PRODUCT_ID)}&status=active`);
  const result = {};

  for (const p of PRICES) {
    const cycle = CYCLES[p.cycle];
    const found = existing.find(
      (x) =>
        x.billing_cycle?.interval === cycle.interval &&
        x.billing_cycle?.frequency === cycle.frequency &&
        x.unit_price?.amount === p.amount &&
        x.unit_price?.currency_code === CURRENCY,
    );
    if (found) {
      console.log(`exists  ${p.name.padEnd(24)} ${found.id}`);
      result[`${p.plan}_${p.cycle}`] = found.id;
      continue;
    }
    const created = await api("POST", "/prices", {
      product_id: PRODUCT_ID,
      description: p.description,
      name: p.name,
      unit_price: { amount: p.amount, currency_code: CURRENCY },
      billing_cycle: cycle,
    });
    console.log(`created ${p.name.padEnd(24)} ${created.data.id}`);
    result[`${p.plan}_${p.cycle}`] = created.data.id;
  }

  writeFileSync(PRICES_FILE, JSON.stringify(result, null, 2) + "\n");
  console.log(`\nWrote ${PRICES_FILE}`);
}

main().catch((err) => {
  console.error("\nFAILED");
  console.error(err.message);
  process.exit(1);
});
