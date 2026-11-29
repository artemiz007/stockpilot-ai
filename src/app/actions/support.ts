"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusiness } from "@/lib/auth";
import { sql, sqlOne, execute } from "@/lib/db";
import { supportSchema, ticketReplySchema, parseForm } from "@/lib/validation";
import { rateLimit, audit } from "@/lib/audit";
import { answerSupportQuestion } from "@/lib/support";
import { notifyOwner } from "@/lib/notifications";

type Result = { error?: string; ok?: boolean; message?: string };

export async function createTicketAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const ctx = await requireBusiness();
  const parsed = parseForm(supportSchema, Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error };
  const data = parsed.data;

  const limit = await rateLimit(`ticket:${ctx.business.id}`, 10, 3600);
  if (!limit.ok) return { error: "You have opened several tickets recently. Please wait before creating another." };

  const escalated = ["billing"].includes(data.category) || /\b(refund|charge|fraud|hacked|security)\b/i.test(data.message);
  const ticket = await sqlOne<{ id: string }>(
    `insert into support_tickets (business_id, created_by, subject, category, priority, status, escalated)
     values ($1,$2,$3,$4,$5,'open',$6) returning id`,
    [ctx.business.id, ctx.user.id, data.subject, data.category, escalated ? "high" : data.priority, escalated],
  );
  if (!ticket) return { error: "Could not create the ticket." };

  await sql(`insert into support_messages (ticket_id, author_type, author_id, body) values ($1,'customer',$2,$3)`, [
    ticket.id,
    ctx.user.id,
    data.message,
  ]);

  // AI first-line response grounded in the knowledge base; escalates billing/security automatically.
  const answer = await answerSupportQuestion({ businessId: ctx.business.id, question: `${data.subject}\n${data.message}`, planName: ctx.entitlements.planName });
  await sql(`insert into support_messages (ticket_id, author_type, body) values ($1,'ai',$2)`, [ticket.id, answer.answer]);
  if (answer.escalate && !escalated) {
    await execute(`update support_tickets set escalated=true, priority=$2 where id=$1`, [ticket.id, answer.suggestedPriority]);
  }

  await notifyOwner(ctx.business.id, {
    category: "system",
    title: `Support ticket opened — ${data.subject}`,
    body: `Ticket ${ticket.id.slice(0, 8)} was created. The assistant replied immediately; a human will follow up within one business day.`,
  });
  await audit({
    businessId: ctx.business.id,
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "support.ticket_created",
    entity: "support_ticket",
    entityId: ticket.id,
    metadata: { category: data.category, escalated },
  });
  revalidatePath("/support");
  redirect(`/support/${ticket.id}`);
}

export async function replyToTicketAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const ctx = await requireBusiness();
  const parsed = parseForm(ticketReplySchema, Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error };

  const ticket = await sqlOne<any>(`select id, status from support_tickets where id=$1 and business_id=$2`, [parsed.data.ticketId, ctx.business.id]);
  if (!ticket) return { error: "Ticket not found" };
  if (["closed", "resolved"].includes(ticket.status)) return { error: "This ticket is closed. Open a new one if you still need help." };

  await sql(`insert into support_messages (ticket_id, author_type, author_id, body) values ($1,'customer',$2,$3)`, [
    parsed.data.ticketId,
    ctx.user.id,
    parsed.data.body,
  ]);
  if (parsed.data.close) {
    await execute(`update support_tickets set status='closed', updated_at=now() where id=$1`, [parsed.data.ticketId]);
  } else {
    await execute(`update support_tickets set status='open', updated_at=now() where id=$1`, [parsed.data.ticketId]);
  }
  revalidatePath(`/support/${parsed.data.ticketId}`);
  revalidatePath("/support");
  return { ok: true, message: parsed.data.close ? "Ticket closed." : "Reply sent." };
}

export async function closeTicketAction(formData: FormData): Promise<void> {
  const ctx = await requireBusiness();
  const id = String(formData.get("id") || "");
  await execute(`update support_tickets set status='closed', updated_at=now() where id=$1 and business_id=$2`, [id, ctx.business.id]);
  revalidatePath("/support");
  revalidatePath(`/support/${id}`);
}

export async function askSupportAssistantAction(_prev: { answer?: string; sources?: { question: string; slug: string }[]; escalate?: boolean } | null, formData: FormData) {
  const ctx = await requireBusiness();
  const question = String(formData.get("question") || "").trim();
  if (question.length < 5) return { answer: "Please describe your question in a little more detail." };
  const limit = await rateLimit(`support-ai:${ctx.business.id}`, 30, 3600);
  if (!limit.ok) return { answer: "You have reached the hourly limit for the support assistant. Please create a ticket instead.", escalate: true };
  const result = await answerSupportQuestion({ businessId: ctx.business.id, question, planName: ctx.entitlements.planName });
  return { answer: result.answer, sources: result.sources, escalate: result.escalate };
}
