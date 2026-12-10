import { NextResponse } from "next/server";
import { requireBusiness } from "@/lib/auth";
import { TEAM_CHAT_PLANS } from "@/lib/domain";
import { listTeamMessages, postTeamMessage } from "@/lib/chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PLAN_ERROR = `Team chat is included in the ${TEAM_CHAT_PLANS.map((code) => code[0].toUpperCase() + code.slice(1)).join(" and ")} plans.`;

/** New messages since a timestamp, for the open chat page. */
export async function GET(request: Request) {
  const ctx = await requireBusiness();
  if (!ctx.entitlements.teamChat) return NextResponse.json({ error: PLAN_ERROR }, { status: 403 });
  const url = new URL(request.url);
  const after = url.searchParams.get("after");
  const messages = await listTeamMessages(ctx.business.id, { after });
  return NextResponse.json({ messages, serverTime: new Date().toISOString() });
}

export async function POST(request: Request) {
  const ctx = await requireBusiness();
  if (!ctx.entitlements.teamChat) return NextResponse.json({ error: PLAN_ERROR }, { status: 403 });
  let payload: any = null;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const result = await postTeamMessage({
    businessId: ctx.business.id,
    userId: ctx.user.id,
    authorName: ctx.user.full_name || ctx.user.email.split("@")[0],
    body: String(payload?.body ?? ""),
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ message: result.message });
}
