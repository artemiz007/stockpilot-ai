/**
 * Daily automation for the Netlify build.
 *
 * Netlify invokes this on the schedule below; it then calls the app's own cron route,
 * which owns all the job logic and authenticates with CRON_SECRET. Nothing about the
 * jobs changes — only the trigger.
 *
 * Required Netlify environment variables (Site configuration → Environment variables):
 *   CRON_SECRET    same value as on the app, 32+ random bytes
 *   URL            set by Netlify automatically (primary site URL)
 *
 * Optional, for the failure email (same values as the app):
 *   RESEND_API_KEY, EMAIL_FROM, PLATFORM_EMAIL
 * Without them a failure only appears in the function log.
 */

// 03:00 UTC, once a day.
export const config = { schedule: "0 3 * * *" };

/** Emails the platform owner when this trigger fails, so a silent failure is not silent. */
async function alertOwner(subject, text) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const to = process.env.PLATFORM_EMAIL;
  if (!key || !from || !to) {
    console.error("[daily-cron] alert not sent: set RESEND_API_KEY, EMAIL_FROM and PLATFORM_EMAIL.");
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        text: `${text}\n\nTime: ${new Date().toISOString()}\nOpen https://stockpilotai.trade/admin/automation to see the run log.`,
      }),
    });
    if (!res.ok) console.error(`[daily-cron] alert failed: resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
  } catch (error) {
    console.error("[daily-cron] alert failed:", error);
  }
}

export default async function runDailyCron() {
  const base = process.env.URL || process.env.DEPLOY_PRIME_URL;
  const secret = process.env.CRON_SECRET;

  if (!base) {
    console.error("[daily-cron] URL is not set; cannot reach the site.");
    await alertOwner("StockPilot AI daily jobs did not start", "The Netlify scheduled function has no URL, so it could not call the app.");
    return new Response("URL is not set", { status: 500 });
  }
  if (!secret) {
    console.error("[daily-cron] CRON_SECRET is not set; the cron route would answer 503.");
    await alertOwner("StockPilot AI daily jobs did not start", "CRON_SECRET is not set on Netlify, so the app refused the request with 503.");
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
    if (!res.ok) {
      await alertOwner(
        `StockPilot AI daily jobs failed (HTTP ${res.status})`,
        `The cron route answered HTTP ${res.status} after ${Date.now() - started} ms.\n\n${body.slice(0, 1200)}`,
      );
    }
    return new Response(body.slice(0, 2000), {
      status: res.ok ? 200 : 502,
      headers: { "content-type": "application/json" },
    });
  } catch (err) {
    console.error(`[daily-cron] request to ${base}/api/cron/all failed:`, err);
    await alertOwner("StockPilot AI daily jobs could not reach the site", `The request to ${base}/api/cron/all failed: ${String(err)}`);
    return new Response(String(err), { status: 502 });
  }
}
