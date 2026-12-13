#!/usr/bin/env node
/**
 * Read-only health check for the rotated credentials.
 *
 * Each call proves that the key stored in .env is still alive, and that the
 * live site still answers. It changes nothing and sends no email.
 * It prints a fingerprint of each key (first 4 + last 4 characters), never
 * the full value.
 *
 * Usage:  node scripts/verify-keys.mjs        (or: bun scripts/verify-keys.mjs)
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(here, "..", ".env");

const env = {};
for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
  if (!/^[A-Z0-9_]+=/.test(line)) continue;
  const i = line.indexOf("=");
  env[line.slice(0, i)] = line.slice(i + 1).trim().replace(/^"(.*)"$/, "$1");
}

const fingerprint = (value) =>
  value ? `${value.slice(0, 4)}…${value.slice(-4)} (${value.length} chars)` : "MISSING";

async function hit(label, url, init = {}) {
  const started = Date.now();
  try {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(25000) });
    const text = await response.text();
    return {
      label,
      status: response.status,
      ms: Date.now() - started,
      body: text.replace(/\s+/g, " ").slice(0, 200),
    };
  } catch (error) {
    return { label, status: "ERROR", ms: Date.now() - started, body: String(error?.message ?? error).slice(0, 200) };
  }
}

const bearer = (key) => ({ headers: { Authorization: `Bearer ${key}` } });
const live = "https://stockpilotai.trade";

const baseAi = (env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
const paddleBase = (env.PADDLE_ENV || "").toLowerCase().includes("sandbox")
  ? "https://sandbox-api.paddle.com"
  : "https://api.paddle.com";

const checks = [
  {
    vendor: "Resend email",
    key: fingerprint(env.RESEND_API_KEY),
    check: () => hit("resend /domains", "https://api.resend.com/domains", bearer(env.RESEND_API_KEY)),
    alive: (r) => r.status === 200 || (r.status === 401 && /restricted/i.test(r.body)),
  },
  {
    vendor: "Google AI (Gemini) model",
    key: fingerprint(env.OPENAI_API_KEY),
    check: () => hit(`gemini ${env.OPENAI_MODEL || "model"} list`, `${baseAi}/models`, bearer(env.OPENAI_API_KEY)),
    alive: (r) => r.status === 200,
  },
  ...(env.OPENAI_API_KEY_2
    ? [{
        vendor: "Google AI (Gemini) backup key",
        key: fingerprint(env.OPENAI_API_KEY_2),
        check: () => hit("gemini backup key model list", `${baseAi}/models`, bearer(env.OPENAI_API_KEY_2)),
        alive: (r) => r.status === 200,
      }]
    : []),
  {
    vendor: "Paddle billing",
    key: fingerprint(env.PADDLE_API_KEY),
    check: () => hit("paddle /prices", `${paddleBase}/prices?per_page=1`, bearer(env.PADDLE_API_KEY)),
    alive: (r) => r.status === 200,
  },
];

const siteChecks = [
  () => hit("live /", `${live}/`),
  () => hit("live /api/health", `${live}/api/health`),
  () => hit("live /login", `${live}/login`),
];

console.log(`Base URL (AI): ${baseAi}`);
console.log(`Paddle API:    ${paddleBase}\n`);

let failed = 0;

for (const entry of checks) {
  const result = await entry.check();
  const ok = entry.alive(result);
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${entry.vendor}`);
  console.log(`      key   ${entry.key}`);
  console.log(`      HTTP  ${result.status} in ${result.ms} ms`);
  console.log(`      body  ${result.body || "(empty)"}\n`);
}

for (const run of siteChecks) {
  const result = await run();
  const ok = typeof result.status === "number" && result.status < 400;
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${result.label}  HTTP ${result.status} in ${result.ms} ms`);
  if (result.label.endsWith("/api/health")) console.log(`      body  ${result.body}`);
}

console.log(failed === 0 ? "\nALL CHECKS PASSED" : `\n${failed} CHECK(S) FAILED`);
process.exit(failed === 0 ? 0 : 1);
