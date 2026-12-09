import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/auth";
import { billingPortalUrl } from "@/lib/billing";

export async function POST() {
  const ctx = await requireOwner();
  const origin = process.env.APP_ORIGIN || "http://localhost:3000";
  const url = await billingPortalUrl(ctx.business.id, `${origin}/billing`).catch(() => null);
  // 303 makes the browser follow with GET. A 307 would repeat the POST at Paddle.
  return NextResponse.redirect(url || `${origin}/billing?portal=unavailable`, 303);
}
