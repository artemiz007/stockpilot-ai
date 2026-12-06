import "server-only";
import { emailConfigured, emailReplyToHeader } from "@/lib/notifications";

/**
 * Sends a transactional message. Returns false when the email channel is not
 * configured (local development), so callers can surface a usable link instead
 * of silently dropping the message.
 */
export async function sendTransactionalEmail(input: { to: string; subject: string; body: string }): Promise<boolean> {
  if (!emailConfigured()) {
    console.info(`[mailer] email not configured — would send "${input.subject}" to ${input.to}`);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [input.to],
        ...emailReplyToHeader(),
        subject: input.subject,
        text: input.body,
      }),
    });
    if (!res.ok) {
      console.error(`[mailer] resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
      return false;
    }
    return true;
  } catch (error) {
    console.error("[mailer] failed", error);
    return false;
  }
}
