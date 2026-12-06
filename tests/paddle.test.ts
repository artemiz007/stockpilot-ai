import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// src/lib/paddle.ts is a server module; the `server-only` guard throws in a plain
// node environment, so it is stubbed for the test run.
vi.mock("server-only", () => ({}));

import { paddlePriceId, verifyPaddleSignature } from "@/lib/paddle";

const SECRET = "pdl_ntfset_test_secret";

function sign(body: string, timestamp = Math.floor(Date.now() / 1000), secret = SECRET): string {
  const h1 = createHmac("sha256", secret).update(`${timestamp}:${body}`).digest("hex");
  return `ts=${timestamp};h1=${h1}`;
}

describe("paddle price map", () => {
  it("returns a price id for every plan and interval", () => {
    for (const plan of ["starter", "business", "professional"]) {
      for (const interval of ["month", "year"] as const) {
        const id = paddlePriceId(plan, interval);
        expect(id, `${plan}/${interval}`).toMatch(/^pri_/);
      }
    }
  });

  it("returns null for an unknown plan", () => {
    expect(paddlePriceId("enterprise", "month")).toBeNull();
  });

  it("lets an environment variable override a price id", () => {
    process.env.PADDLE_PRICE_STARTER_MONTHLY = "pri_override_test";
    expect(paddlePriceId("starter", "month")).toBe("pri_override_test");
    delete process.env.PADDLE_PRICE_STARTER_MONTHLY;
    expect(paddlePriceId("starter", "month")).toMatch(/^pri_/);
  });
});

describe("paddle webhook signature", () => {
  const body = JSON.stringify({ event_id: "evt_1", event_type: "transaction.completed", data: { id: "txn_1" } });

  beforeEach(() => {
    process.env.PADDLE_WEBHOOK_SECRET = SECRET;
  });

  afterEach(() => {
    delete process.env.PADDLE_WEBHOOK_SECRET;
  });

  it("accepts a correctly signed body", () => {
    expect(verifyPaddleSignature(body, sign(body))).toBe(true);
  });

  it("rejects a body that changed after signing", () => {
    const header = sign(body);
    expect(verifyPaddleSignature(body.replace("txn_1", "txn_2"), header)).toBe(false);
  });

  it("rejects a signature made with a different secret", () => {
    expect(verifyPaddleSignature(body, sign(body, undefined, "pdl_ntfset_wrong"))).toBe(false);
  });

  it("rejects a stale timestamp", () => {
    const old = Math.floor(Date.now() / 1000) - 3600;
    expect(verifyPaddleSignature(body, sign(body, old))).toBe(false);
  });

  it("rejects a missing or malformed header", () => {
    expect(verifyPaddleSignature(body, null)).toBe(false);
    expect(verifyPaddleSignature(body, "")).toBe(false);
    expect(verifyPaddleSignature(body, "ts=notanumber;h1=abc")).toBe(false);
    expect(verifyPaddleSignature(body, "h1=abc")).toBe(false);
  });

  it("throws when no endpoint secret is configured", () => {
    delete process.env.PADDLE_WEBHOOK_SECRET;
    expect(() => verifyPaddleSignature(body, sign(body))).toThrow(/PADDLE_WEBHOOK_SECRET/);
  });
});
