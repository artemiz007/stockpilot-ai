/**
 * Daily automation, replacing the `crons` entry that used to live in vercel.json.
 *
 * Netlify invokes this on the schedule below; it then calls the app's own cron route,
 * which owns all the job logic and authenticates with CRON_SECRET. Nothing about the
 * jobs changes — only the trigger.
 *
 * Required Netlify environment variables (Site configuration → Environment variables):
 *   CRON_SECRET   same value as on the app, 32+ random bytes
 *   URL           set by Netlify automatically (primary site URL)
 */

// 03:00 UTC, same schedule as the Vercel cron it replaces.
export const config = { schedule: "0 3 * * *" };

export default async function runDailyCron() {
  const base = process.env.URL || process.env.DEPLOY_PRIME_URL;
  const secret = process.env.CRON_SECRET;

  if (!base) {
    console.error("[daily-cron] URL is not set; cannot reach the site.");
    return new Response("URL is not set", { status: 500 });
  }
  if (!secret) {
    console.error("[daily-cron] CRON_SECRET is not set; the cron route would answer 503.");
    return new Response("CRON_SECRET is not set", { status: 500 });
  }

  const started = Date.now();
  try {
    const res = await fetch(`${base}/api/cron/all`, {
      method: "POST",
      headers: { authorization: `Bearer ${secret}` },
    });
    const body = await res.text();
    console.log(`[daily-cron] ${res.status} in ${Date.now() - started}ms: ${body.slice(0, 2000)}`);
    return new Response(body.slice(0, 2000), {
      status: res.ok ? 200 : 502,
      headers: { "content-type": "application/json" },
    });
  } catch (err) {
    console.error(`[daily-cron] request to ${base}/api/cron/all failed:`, err);
    return new Response(String(err), { status: 502 });
  }
}
