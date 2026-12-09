"use server";

import { z } from "zod";
import { sqlOne } from "@/lib/db";
import { audit, rateLimit } from "@/lib/audit";
import { sendTransactionalEmail } from "@/lib/mailer";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email: z.string().trim().email("Enter a valid email").max(200),
  company: z.string().trim().max(120).optional().or(z.literal("")),
  message: z.string().trim().min(10, "Please add a little more detail").max(3000),
});

export async function submitContact(_prev: { error?: string; ok?: boolean } | null, formData: FormData) {
  const parsed = contactSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const ip = "public-contact";
  const limit = await rateLimit(`${ip}:${parsed.data.email}`, 5, 3600);
  if (!limit.ok) return { error: "You have sent several messages already. Please try again later." };

  const ticket = await sqlOne<{ id: string }>(
    `insert into support_tickets (business_id, created_by, subject, category, priority, status, channel)
     values (null, null, $1, 'general', 'normal', 'open', 'website') returning id`,
    [`Website enquiry — ${parsed.data.company || parsed.data.name}: ${parsed.data.message.slice(0, 80)}`],
  );
  await audit({
    action: "public.contact_submitted",
    entity: "support_ticket",
    actorEmail: parsed.data.email,
    metadata: { name: parsed.data.name, company: parsed.data.company ?? "", message: parsed.data.message },
  });

  // Email the team. The ticket alone is invisible until someone opens the dashboard.
  const inbox = (process.env.PLATFORM_EMAIL || "billing@stockpilotai.trade").trim();
  const delivered = await sendTransactionalEmail({
    to: inbox,
    replyTo: parsed.data.email,
    subject: `Website enquiry from ${parsed.data.name}${parsed.data.company ? ` (${parsed.data.company})` : ""}`,
    body: [
      "New message from the contact form.",
      "",
      `Name:     ${parsed.data.name}`,
      `Email:    ${parsed.data.email}`,
      `Business: ${parsed.data.company || "not given"}`,
      `Ticket:   ${ticket?.id ?? "not saved"}`,
      "",
      "Message:",
      parsed.data.message,
      "",
      `Reply to this email to answer ${parsed.data.name} directly.`,
    ].join("\n"),
  });
  if (!delivered) console.error(`[contact] enquiry email not sent for ticket ${ticket?.id ?? "unknown"}`);

  return { ok: true };
}
