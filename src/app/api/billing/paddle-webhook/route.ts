import { NextResponse } from "next/server";
import { BillingError, processPaddleEvent } from "@/lib/billing";
import { PaddleError, verifyPaddleSignature } from "@/lib/paddle";

export const runtime = "nodejs";

/**
 * Paddle webhook. The signature is verified over the raw body before the event
 * is parsed, and each event id is claimed once so a replay cannot double-apply.
 */
export async function POST(request: Request) {
  const signature = request.headers.get("paddle-signature");
  const rawBody = await request.text();

  // Never echo configuration state back to the caller; log it instead.
  if (!(process.env.PADDLE_WEBHOOK_SECRET || "").trim()) {
    console.error("paddle webhook rejected: PADDLE_WEBHOOK_SECRET is not set");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 });
  }

  try {
    if (!verifyPaddleSignature(rawBody, signature)) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
    }
  } catch (error) {
    const message = error instanceof PaddleError || error instanceof BillingError ? error.message : "Webhook verification failed";
    console.error("paddle webhook rejected", message);
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  let event: any;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const result = await processPaddleEvent(event);
    return NextResponse.json({ received: true, ...result });
  } catch (error: any) {
    console.error("paddle webhook failed", error);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
