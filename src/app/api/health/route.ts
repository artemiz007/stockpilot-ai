import { NextResponse } from "next/server";
import { sqlOne } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const started = Date.now();
  try {
    const row = await sqlOne<{ ok: number }>(`select 1 as ok`);
    return NextResponse.json({
      status: row ? "ok" : "degraded",
      database: process.env.DATABASE_URL ? "external" : "embedded",
      latencyMs: Date.now() - started,
      time: new Date().toISOString(),
    });
  } catch (error: any) {
    return NextResponse.json({ status: "error", message: String(error?.message ?? error).slice(0, 200) }, { status: 503 });
  }
}
