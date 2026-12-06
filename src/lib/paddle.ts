import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Paddle Billing adapter (server side only).
 *
 * Paddle acts as merchant of record, so the app never sees card data. Two
 * credentials are required, both server-side only:
 *   PADDLE_API_KEY        - API key used to create transactions / manage subscriptions
 *   PADDLE_WEBHOOK_SECRET - endpoint secret used to verify inbound webhook signatures
 * PADDLE_ENV chooses live (default) or sandbox.
 */

export class PaddleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaddleError";
  }
}

export type BillingInterval = "month" | "year";

/** Price IDs created in Paddle (USD, monthly and annual) for the three plans. */
const PRICE_IDS: Record<string, string> = {
  "starter:month": "pri_01m95pf8gqcagv1akmdpeqjsz2",
  "starter:year": "pri_01m95pf8rejdp0n4yymkppfbq1",
  "business:month": "pri_01m95pf8zw4whtwerffdmvkpf3",
  "business:year": "pri_01m95pf979x8s15e1zpyx3rxnn",
  "professional:month": "pri_01m95pf9enhz7p0txscfxkb5rh",
  "professional:year": "pri_01m95pf9p8egx6nqagy5d7kr7b",
};

export function paddleConfigured(): boolean {
  return Boolean((process.env.PADDLE_API_KEY || "").trim());
}

export function paddleApiBase(): string {
  return (process.env.PADDLE_ENV || "live").toLowerCase() === "sandbox"
    ? "https://sandbox-api.paddle.com"
    : "https://api.paddle.com";
}

/**
 * Price IDs are stable but can be overridden per environment without a code
 * change, e.g. PADDLE_PRICE_BUSINESS_ANNUAL for a sandbox catalog.
 */
export function paddlePriceId(planCode: string, interval: BillingInterval): string | null {
  const envKey = `PADDLE_PRICE_${planCode.toUpperCase()}_${interval === "year" ? "ANNUAL" : "MONTHLY"}`;
  const override = (process.env[envKey] || "").trim();
  if (override) return override;
  return PRICE_IDS[`${planCode}:${interval}`] ?? null;
}

async function paddleRequest<T>(method: string, path: string, body?: unknown): Promise<T> {
  const key = (process.env.PADDLE_API_KEY || "").trim();
  if (!key) throw new PaddleError("PADDLE_API_KEY is not set");

  const res = await fetch(paddleApiBase() + path, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "Paddle-Version": "1",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });

  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* non-JSON error body */
  }
  if (!res.ok) {
    const detail = json?.error?.detail ?? json?.error?.code ?? text.slice(0, 300);
    throw new PaddleError(`Paddle ${method} ${path} failed (${res.status}): ${detail}`);
  }
  return json as T;
}

export type PaddleCheckoutInput = {
  businessId: string;
  planCode: string;
  interval: BillingInterval;
};

/**
 * Creates a Paddle transaction and returns its hosted checkout URL. The tenant
 * is carried in custom_data so the webhook can activate the right subscription
 * without trusting anything the browser sends back.
 */
export async function createPaddleCheckout(input: PaddleCheckoutInput): Promise<{ url: string; transactionId: string }> {
  const priceId = paddlePriceId(input.planCode, input.interval);
  if (!priceId) throw new PaddleError(`No Paddle price is configured for ${input.planCode}/${input.interval}`);

  const res = await paddleRequest<{ data: { id: string; checkout?: { url?: string | null } | null } }>(
    "POST",
    "/transactions",
    {
      items: [{ price_id: priceId, quantity: 1 }],
      collection_mode: "automatic",
      custom_data: {
        business_id: input.businessId,
        plan_code: input.planCode,
        interval: input.interval,
      },
    },
  );

  const url = res.data?.checkout?.url;
  if (!url) throw new PaddleError("Paddle did not return a checkout URL");
  return { url, transactionId: res.data.id };
}

/**
 * Schedules (or clears) cancellation at the end of the current billing period.
 *
 * Paddle cancels through its own operation, POST /subscriptions/{id}/cancel —
 * `scheduled_change` on PATCH is read-only and only accepts null to clear a
 * change already scheduled.
 */
export async function paddleSetCancelAtPeriodEnd(subscriptionId: string, cancelAtPeriodEnd: boolean): Promise<void> {
  const id = encodeURIComponent(subscriptionId);
  if (!cancelAtPeriodEnd) {
    await paddleRequest("PATCH", `/subscriptions/${id}`, { scheduled_change: null });
    return;
  }
  await paddleRequest("POST", `/subscriptions/${id}/cancel`, { effective_from: "next_billing_period" });
}

/** Cancels the subscription now; Paddle stops billing at once and marks it canceled. */
export async function paddleCancelImmediately(subscriptionId: string): Promise<string | null> {
  const res = await paddleRequest<{ data?: { status?: string } }>(
    "POST",
    `/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`,
    { effective_from: "immediately" },
  );
  return res.data?.status ?? null;
}

/**
 * Creates a Paddle-hosted customer portal session: the page where the customer
 * updates the card, cancels and downloads invoices themselves. Paddle does not
 * accept a return URL on this endpoint, so the caller handles the way back.
 */
export async function createPaddlePortalSession(customerId: string, subscriptionIds: string[]): Promise<string> {
  const res = await paddleRequest<{ data: { urls?: { general?: { overview?: string | null } } } }>(
    "POST",
    `/customers/${encodeURIComponent(customerId)}/portal-sessions`,
    { subscription_ids: subscriptionIds },
  );
  const url = res.data?.urls?.general?.overview;
  if (!url) throw new PaddleError("Paddle did not return a customer portal URL");
  return url;
}

/**
 * Verifies the Paddle-Signature header, which looks like
 * `ts=1671552777;h1=<hmac sha256 of "ts:rawBody">`.
 *
 * The timestamp is checked against a tolerance window so a captured request
 * cannot be replayed later.
 */
export function verifyPaddleSignature(rawBody: string, header: string | null, toleranceSeconds = 300): boolean {
  const secret = (process.env.PADDLE_WEBHOOK_SECRET || "").trim();
  if (!secret) throw new PaddleError("PADDLE_WEBHOOK_SECRET is not set");
  if (!header) return false;

  let timestamp = "";
  const signatures: string[] = [];
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index <= 0) continue;
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (name === "ts") timestamp = value;
    else if (name === "h1") signatures.push(value);
  }
  if (!timestamp || signatures.length === 0) return false;

  const seconds = Number(timestamp);
  if (!Number.isFinite(seconds)) return false;
  if (Math.abs(Date.now() / 1000 - seconds) > toleranceSeconds) return false;

  const expected = Buffer.from(createHmac("sha256", secret).update(`${timestamp}:${rawBody}`).digest("hex"), "hex");
  return signatures.some((signature) => {
    const provided = Buffer.from(signature, "hex");
    return provided.length === expected.length && timingSafeEqual(provided, expected);
  });
}
