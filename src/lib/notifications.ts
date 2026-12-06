import "server-only";
import { sql, sqlOne, execute } from "@/lib/db";
import { formatMoney } from "@/lib/domain";

/**
 * Notification delivery. Each channel is a real adapter that activates when its
 * credentials exist; otherwise the message is recorded as `failed` with a clear
 * reason so the UI can show "channel not configured" instead of pretending.
 */

type Channel = "in_app" | "email" | "whatsapp";

export async function notify(input: {
  businessId: string;
  userId?: string | null;
  channel: Channel;
  category?: string;
  title: string;
  body: string;
}): Promise<{ ok: boolean; error?: string }> {
  const id = await sqlOne<{ id: string }>(
    `insert into notifications (business_id, user_id, channel, category, title, body, status)
     values ($1,$2,$3,$4,$5,$6,'pending') returning id`,
    [input.businessId, input.userId ?? null, input.channel, input.category ?? "system", input.title, input.body],
  );
  if (!id) return { ok: false, error: "could not queue notification" };

  let result: { ok: boolean; error?: string };
  if (input.channel === "in_app") {
    await execute(`update notifications set status='sent', sent_at=now() where id=$1`, [id.id]);
    return { ok: true };
  }
  if (input.channel === "email") result = await sendEmail(input.businessId, input.title, input.body);
  else result = await sendWhatsApp(input.businessId, input.body);

  await execute(
    `update notifications set status=$2, sent_at=case when $2='sent' then now() else null end, error=$3 where id=$1`,
    [id.id, result.ok ? "sent" : "failed", result.error ?? null],
  );
  return result;
}

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

/**
 * `Reply-To` is only sent when the operator names a mailbox explicitly.
 * Defaulting to an address with no MX record would swallow customer replies
 * silently, which is worse than leaving the header off entirely.
 */
export function emailReplyToHeader(): { reply_to?: string[] } {
  const value = (process.env.EMAIL_REPLY_TO || "").trim();
  return value ? { reply_to: [value] } : {};
}

async function sendEmail(businessId: string, subject: string, body: string): Promise<{ ok: boolean; error?: string }> {
  if (!emailConfigured()) return { ok: false, error: "Email channel not configured (set RESEND_API_KEY and EMAIL_FROM)." };
  const owner = await sqlOne<{ email: string }>(
    `select u.email from businesses b join business_members m on m.business_id = b.id and m.role='owner'
     join users u on u.id = m.user_id where b.id=$1 limit 1`,
    [businessId],
  );
  if (!owner) return { ok: false, error: "No owner email on file" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [owner.email],
        ...emailReplyToHeader(),
        subject,
        html: `<div style="font-family:system-ui,sans-serif;line-height:1.6;max-width:600px"><h2 style="margin:0 0 12px">${escapeHtml(subject)}</h2><pre style="white-space:pre-wrap;font-family:inherit;margin:0">${escapeHtml(body)}</pre><p style="color:#64748b;font-size:12px;margin-top:24px">StockPilot AI</p></div>`,
      }),
    });
    if (!res.ok) return { ok: false, error: `Resend ${res.status}: ${(await res.text()).slice(0, 200)}` };
    return { ok: true };
  } catch (error: any) {
    return { ok: false, error: String(error?.message ?? error) };
  }
}

export function whatsappConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

async function sendWhatsApp(businessId: string, body: string): Promise<{ ok: boolean; error?: string }> {
  if (!whatsappConfigured()) {
    return { ok: false, error: "WhatsApp channel not configured (set WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID)." };
  }
  const prefs = await sqlOne<{ whatsapp_number: string | null }>(
    `select whatsapp_number from notification_preferences where business_id=$1`,
    [businessId],
  );
  if (!prefs?.whatsapp_number) return { ok: false, error: "No WhatsApp number configured" };
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: prefs.whatsapp_number.replace(/[^\d+]/g, ""),
        type: "text",
        text: { body: body.slice(0, 4000) },
      }),
    });
    if (!res.ok) return { ok: false, error: `WhatsApp ${res.status}: ${(await res.text()).slice(0, 200)}` };
    return { ok: true };
  } catch (error: any) {
    return { ok: false, error: String(error?.message ?? error) };
  }
}

/** Owner-facing alert respecting notification_preferences. */
export async function notifyOwner(businessId: string, opts: { title: string; body: string; category: "low_stock" | "expiry" | "report" | "system" }) {
  const prefs = await sqlOne<any>(`select * from notification_preferences where business_id=$1`, [businessId]);
  const wantEmail =
    !prefs ||
    (opts.category === "low_stock" && prefs.low_stock_email) ||
    (opts.category === "expiry" && prefs.expiry_email) ||
    (opts.category === "report" && prefs.report_email) ||
    opts.category === "system";

  const results: string[] = [];
  const inApp = await notify({ businessId, channel: "in_app", title: opts.title, body: opts.body, category: opts.category });
  results.push(`in_app:${inApp.ok ? "sent" : "failed"}`);

  if (wantEmail) {
    const email = await notify({ businessId, channel: "email", title: opts.title, body: opts.body, category: opts.category });
    results.push(`email:${email.ok ? "sent" : email.error}`);
  }
  if (prefs?.whatsapp_enabled) {
    const wa = await notify({ businessId, channel: "whatsapp", title: opts.title, body: opts.body, category: opts.category });
    results.push(`whatsapp:${wa.ok ? "sent" : wa.error}`);
  }
  return results;
}

export function formatAlertBody(lines: string[]): string {
  return lines.join("\n");
}

export function money(value: number, currency: string): string {
  return formatMoney(value, currency);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

export async function unreadNotificationCount(businessId: string): Promise<number> {
  const row = await sqlOne<{ count: string }>(
    `select count(*)::text as count from notifications where business_id=$1 and channel='in_app' and status <> 'read'`,
    [businessId],
  );
  return Number(row?.count ?? 0);
}
