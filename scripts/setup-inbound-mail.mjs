#!/usr/bin/env node
/**
 * Turns on Cloudflare Email Routing for the launch domain and forwards the three
 * public aliases (support@, billing@, privacy@) to one destination inbox.
 *
 * Needs an API token scoped to the zone with Zone:Read, Zone Settings:Write and
 * Email Routing Rules:Write, plus the account-scoped Email Routing Addresses:Write.
 * Supply it as CF_API_TOKEN or write it to
 * .cloudflare-token in the project root (gitignored). Safe to re-run: existing
 * rules and destinations are detected rather than duplicated.
 *
 *   node scripts/setup-inbound-mail.mjs --dry-run
 *   node scripts/setup-inbound-mail.mjs
 */
import { existsSync, readFileSync } from "node:fs";

const ZONE_NAME = process.env.MAIL_ZONE || "stockpilotai.trade";
const DESTINATION = process.env.MAIL_DESTINATION || "gokulnandan007@gmail.com";
const ALIASES = ["support", "billing", "privacy"];
const DRY_RUN = process.argv.includes("--dry-run");
const API = "https://api.cloudflare.com/client/v4";

function loadToken() {
  const fromEnv = (process.env.CF_API_TOKEN || "").trim();
  if (fromEnv) return fromEnv;
  const file = new URL("../.cloudflare-token", import.meta.url);
  if (existsSync(file)) {
    const fromFile = readFileSync(file, "utf8").trim();
    if (fromFile) return fromFile;
  }
  throw new Error("No token found: set CF_API_TOKEN or write one to .cloudflare-token");
}

const TOKEN = loadToken();

async function api(method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* non-JSON body */
  }
  if (!json?.success) {
    const errors = json?.errors?.map((e) => `${e.code}: ${e.message}`).join("; ");
    throw new Error(`${method} ${path} failed (${res.status}): ${errors || text.slice(0, 300)}`);
  }
  return json.result;
}

const zones = await api("GET", `/zones?name=${encodeURIComponent(ZONE_NAME)}`);
if (!zones?.length) throw new Error(`Zone ${ZONE_NAME} not found — does the token include Zone:Read for it?`);
const zone = zones[0];
const accountId = zone.account?.id;
if (!accountId) throw new Error("Zone response has no account id; token needs Zone:Read");
console.log(`zone ${zone.name} (${zone.id}) · account ${accountId}`);

const routing = await api("GET", `/zones/${zone.id}/email/routing`);
console.log(`routing: enabled=${routing.enabled} status=${routing.status ?? "unknown"}`);

let destination = (
  await api("GET", `/accounts/${accountId}/email/routing/addresses?per_page=50`)
)?.find((entry) => entry.email?.toLowerCase() === DESTINATION.toLowerCase());

if (!destination) {
  if (DRY_RUN) {
    console.log(`would add destination ${DESTINATION}`);
  } else {
    destination = await api("POST", `/accounts/${accountId}/email/routing/addresses`, { email: DESTINATION });
    console.log(`destination ${DESTINATION} added — check that inbox for Cloudflare's verification link`);
  }
} else {
  console.log(`destination ${DESTINATION}: ${destination.verified ? "verified" : "NOT VERIFIED yet"}`);
}

if (!routing.enabled && !DRY_RUN) {
  // POST .../email/routing/dns both enables routing and adds+ locks the MX and
  // SPF records. It returns the routing settings object, not a record list.
  const settings = await api("POST", `/zones/${zone.id}/email/routing/dns`, {});
  console.log(`routing enabled (enabled=${settings?.enabled} status=${settings?.status ?? "unknown"})`);
}

if (!destination?.verified) {
  console.log("STOP: rules cannot forward until the destination is verified. Click the link Cloudflare emailed, then re-run.");
  process.exit(2);
}

const rules = (await api("GET", `/zones/${zone.id}/email/routing/rules?per_page=100`)) || [];
for (const alias of ALIASES) {
  const address = `${alias}@${ZONE_NAME}`;
  const exists = rules.some((rule) =>
    (rule.matchers || []).some((m) => m.type === "literal" && (m.value || "").toLowerCase() === address),
  );
  if (exists) {
    console.log(`rule ${address} already present`);
    continue;
  }
  if (DRY_RUN) {
    console.log(`would create rule ${address} -> ${DESTINATION}`);
    continue;
  }
  await api("POST", `/zones/${zone.id}/email/routing/rules`, {
    name: alias,
    enabled: true,
    matchers: [{ type: "literal", field: "to", value: address }],
    actions: [{ type: "forward", value: [DESTINATION] }],
  });
  console.log(`rule ${address} -> ${DESTINATION}`);
}

console.log("done. Give DNS a few minutes, then check the apex MX and the cf2024-1._domainkey TXT record.");
