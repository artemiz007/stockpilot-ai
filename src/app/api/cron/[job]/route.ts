import { NextResponse } from "next/server";
import { runAllScheduled, runScheduledJob, SCHEDULED_JOBS, type JobName } from "@/lib/automation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const header = request.headers.get("authorization") || "";
  const bearer = header.startsWith("Bearer ") ? header.slice(7) : "";
  const custom = request.headers.get("x-cron-secret") || "";
  return bearer === secret || custom === secret;
}

async function handle(request: Request, job: string) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json({ error: "CRON_SECRET is not configured on the server." }, { status: 503 });
  }
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const started = Date.now();
  if (job === "all") {
    const summary = await runAllScheduled(new Date());
    return NextResponse.json({ ok: true, job: "all", durationMs: Date.now() - started, summary });
  }
  if (!(SCHEDULED_JOBS as string[]).includes(job)) {
    return NextResponse.json({ error: `Unknown job. Valid: all, ${SCHEDULED_JOBS.join(", ")}` }, { status: 404 });
  }
  const result = await runScheduledJob(job as JobName, { now: new Date() });
  return NextResponse.json({ ok: true, job, durationMs: Date.now() - started, results: result.results });
}

export async function POST(request: Request, { params }: { params: Promise<{ job: string }> }) {
  const { job } = await params;
  return handle(request, job);
}

/** Some schedulers issue GET with the Authorization header, so GET is accepted too. */
export async function GET(request: Request, { params }: { params: Promise<{ job: string }> }) {
  const { job } = await params;
  return handle(request, job);
}
