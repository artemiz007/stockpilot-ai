import { NextResponse } from "next/server";
import { BillingError, processStripeEvent, verifyStripeSignature } from "@/lib/billing";

export const runtime = "nodejs";

/**
 * Stripe webhook. Verifies the signature against the raw body, records the event
 * (unique per provider + event id) and applies it once.
 */
export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const rawBody = await request.text();

  let event;
  try {
    event = verifyStripeSignature(rawBody, signature);
  } catch (error) {
    const message = error instanceof BillingError ? error.message : "Invalid webhook";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    const result = await processStripeEvent(event);
    return NextResponse.json({ received: true, ...result });
  } catch (error: any) {
    console.error("stripe webhook failed", error);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
