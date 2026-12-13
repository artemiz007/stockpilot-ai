import "server-only";

/**
 * Sends a short email to the platform owner (PLATFORM_EMAIL) when something
 * fails silently: an unhandled server error, a cron job that throws, or a
 * scheduled run that did not happen.
 *
 * One message per key per window, so a loop cannot flood the inbox. The window
 * is ALERT_THROTTLE_MINUTES (default 60).
 */

const windowMs = Math.max(1, Number(process.env.ALERT_THROTTLE_MINUTES || 60)) * 60_000;
const lastSentAt = new Map<string, number>();

export function platformEmail(): string {
  return (process.env.PLATFORM_EMAIL || "").trim();
}

export function alertsEnabled(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM && platformEmail());
}

function errorText(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  return String(error);
}

/**
 * Returns true when an email was sent. A throttled or unconfigured alert
 * returns false; it is always written to the server log either way.
 */
export async function sendPlatformAlert(input: {
  key: string;
  subject: string;
  text: string;
  force?: boolean;
}): Promise<boolean> {
  const body = input.text.trim().slice(0, 4000);
  console.error(`[alert] ${input.subject} | ${body.split("\n")[0]}`);

  if (!alertsEnabled()) {
    console.warn("[alert] email not sent: set RESEND_API_KEY, EMAIL_FROM and PLATFORM_EMAIL.");
    return false;
  }

  const now = Date.now();
  const last = lastSentAt.get(input.key) ?? 0;
  if (!input.force && now - last < windowMs) {
    console.info(`[alert] "${input.key}" already sent ${Math.round((now - last) / 60_000)} min ago — not sent again.`);
    return false;
  }
  lastSentAt.set(input.key, now);

  const text = [
    body,
    "",
    `Key: ${input.key}`,
    `Time: ${new Date().toISOString()}`,
    `One message per ${Math.round(windowMs / 60_000)} minutes for the same problem.`,
    "StockPilot AI error monitoring",
  ].join("\n");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [platformEmail()], subject: input.subject, text }),
    });
    if (!res.ok) {
      console.error(`[alert] resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
      return false;
    }
    return true;
  } catch (error) {
    console.error("[alert] send failed", error);
    return false;
  }
}

/** Alert on an error that reached the top of a request. */
export async function alertRequestError(input: {
  error: unknown;
  path: string;
  method: string;
  routePath: string;
  routeType: string;
}): Promise<void> {
  const message = errorText(input.error);
  const stack = input.error instanceof Error ? (input.error.stack || "").split("\n").slice(0, 12).join("\n") : "";
  await sendPlatformAlert({
    key: `request:${input.routePath || input.path}`,
    subject: `StockPilot AI error: ${message.slice(0, 90)}`,
    text: [
      `${input.method} ${input.path} failed.`,
      "",
      `Route: ${input.routePath || "unknown"} (${input.routeType})`,
      `Error: ${message}`,
      stack ? `\n${stack}` : "",
    ].join("\n"),
  });
}
