import { NextResponse } from "next/server";
import { sqlOne } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Read-only check that the daily automation really ran.
 *
 * It answers 200 when the newest job run is less than 26 hours old and no run
 * failed in the last 26 hours. Anything else answers 503, so an outside checker
 * (the cron-watchdog workflow) can email the owner when the schedule stops.
 */
export async function GET() {
  try {
    const row = await sqlOne<{ last_run: string | null; age_hours: string | null; failed_24h: string; last_error: string | null }>(
      `select
         max(started_at)::text as last_run,
         extract(epoch from (now() - max(started_at))) / 3600 as age_hours,
         (select count(*) from automation_jobs where status='failed' and started_at >= now() - interval '26 hours')::text as failed_24h,
         (select left(error, 300) from automation_jobs
            where status='failed' and started_at >= now() - interval '26 hours'
            order by started_at desc limit 1) as last_error
       from automation_jobs`,
    );

    if (!row || !row.last_run) {
      return NextResponse.json({ status: "error", message: "No automation run has ever been recorded." }, { status: 503 });
    }

    const ageHours = Number(row.age_hours);
    const failed = Number(row.failed_24h);
    const stale = !Number.isFinite(ageHours) || ageHours > 26;
    const ok = !stale && failed === 0;

    return NextResponse.json(
      {
        status: ok ? "ok" : "error",
        lastRun: row.last_run,
        ageHours: Math.round(ageHours * 10) / 10,
        failedLast26h: failed,
        lastError: row.last_error,
        reason: stale ? "The daily run is older than 26 hours." : failed > 0 ? "A job failed in the last 26 hours." : undefined,
        time: new Date().toISOString(),
      },
      { status: ok ? 200 : 503 },
    );
  } catch (error: any) {
    return NextResponse.json(
      { status: "error", message: String(error?.message ?? error).slice(0, 200) },
      { status: 503 },
    );
  }
}
