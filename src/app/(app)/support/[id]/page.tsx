import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Bot, CheckCircle2, User } from "lucide-react";
import { requireBusiness } from "@/lib/auth";
import { ticketWithMessages } from "@/lib/support";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ReplyForm } from "@/components/support/reply-form";
import { closeTicketAction } from "@/app/actions/support";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Support ticket" };
export const dynamic = "force-dynamic";

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireBusiness();
  const { id } = await params;
  const data = await ticketWithMessages(ctx.business.id, id);
  if (!data) notFound();
  const { ticket, messages } = data;
  const closed = ["closed", "resolved"].includes(ticket.status);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow={`Ticket ${ticket.id.slice(0, 8)}`}
        title={ticket.subject}
        description={`${ticket.category} · opened ${formatDateTime(ticket.created_at)}${ticket.escalated ? " · escalated to a human" : ""}`}
        actions={
          <>
            <Button asChild variant="ghost" size="sm"><Link href="/support"><ArrowLeft className="h-4 w-4" /> All tickets</Link></Button>
            <Badge tone={closed ? "muted" : "info"}>{ticket.status.replace("_", " ")}</Badge>
          </>
        }
      />

      <Card>
        <CardContent className="space-y-4 p-5">
          {messages.map((message) => (
            <div key={message.id} className="flex gap-3">
              <span
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                  message.author_type === "customer" ? "bg-muted text-muted-foreground" : "bg-primary text-primary-foreground"
                }`}
              >
                {message.author_type === "customer" ? <User className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
              </span>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground">
                  {message.author_type === "customer" ? "You" : message.author_type === "ai" ? "StockPilot assistant" : message.author_type}
                  {" · "}{formatDateTime(message.created_at)}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{message.body}</p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardContent className="p-5">
          {closed ? (
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">This ticket is closed. Open a new ticket if the issue returns.</p>
              <Button asChild size="sm" variant="outline"><Link href="/support">New ticket</Link></Button>
            </div>
          ) : (
            <ReplyForm ticketId={ticket.id} />
          )}
        </CardContent>
      </Card>

      {!closed ? (
        <form action={closeTicketAction} className="mt-3">
          <input type="hidden" name="id" value={ticket.id} />
          <Button type="submit" variant="ghost" size="sm">
            <CheckCircle2 className="h-3.5 w-3.5" /> Mark as resolved
          </Button>
        </form>
      ) : null}
    </div>
  );
}
