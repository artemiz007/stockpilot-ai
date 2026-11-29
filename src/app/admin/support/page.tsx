import { adminTicketList } from "@/lib/admin-queries";
import { sql } from "@/lib/db";
import { adminReplyTicketAction, updateTicketStatusAction } from "@/app/actions/admin";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/table";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Admin · Support" };
export const dynamic = "force-dynamic";

export default async function AdminSupportPage() {
  const tickets = await adminTicketList();
  const messages = await sql<any>(
    `select ticket_id, author_type, body, created_at from support_messages
     where ticket_id in (select id from support_tickets order by created_at desc limit 100)
     order by created_at asc`,
  );
  const byTicket = messages.reduce<Record<string, any[]>>((acc, m) => {
    (acc[m.ticket_id] ||= []).push(m);
    return acc;
  }, {});

  return (
    <div>
      <PageHeader title="Support inbox" description="Every ticket across the platform, including website enquiries. AI first-line replies are visible in each thread." />

      {tickets.length === 0 ? (
        <Card><EmptyState title="No tickets" description="Customer tickets and website enquiries will appear here." /></Card>
      ) : (
        <div className="space-y-3">
          {tickets.map((ticket) => (
            <Card key={ticket.id}>
              <CardContent className="space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">{ticket.subject}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {ticket.business_name || "Website enquiry"} · {ticket.requester_email || "anonymous"} ·{" "}
                      {ticket.category} · {formatDateTime(ticket.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {ticket.escalated ? <Badge tone="danger">escalated</Badge> : null}
                    <Badge tone={ticket.status === "open" ? "info" : ticket.status === "resolved" || ticket.status === "closed" ? "muted" : "warning"}>
                      {ticket.status.replace("_", " ")}
                    </Badge>
                    <Badge tone="muted">{ticket.priority}</Badge>
                  </div>
                </div>

                <div className="space-y-1.5 rounded-lg border border-border bg-muted/30 p-3">
                  {(byTicket[ticket.id] || []).map((m, i) => (
                    <p key={i} className="text-xs leading-relaxed">
                      <span className="font-medium capitalize text-muted-foreground">{m.author_type}: </span>
                      {m.body.length > 400 ? `${m.body.slice(0, 400)}…` : m.body}
                    </p>
                  ))}
                </div>

                {ticket.business_id ? (
                  <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                    <form action={adminReplyTicketAction} className="space-y-2">
                      <input type="hidden" name="ticketId" value={ticket.id} />
                      <Textarea name="body" rows={2} placeholder="Reply to the customer (visible in their support thread)…" />
                      <Button type="submit" size="sm">Send reply</Button>
                    </form>
                    <div className="space-y-1">
                      {["in_progress", "waiting_customer", "resolved", "closed"].map((status) => (
                        <form key={status} action={updateTicketStatusAction}>
                          <input type="hidden" name="ticketId" value={ticket.id} />
                          <input type="hidden" name="status" value={status} />
                          <Button type="submit" size="sm" variant="outline" className="w-full justify-start text-[11px]">
                            Mark {status.replace("_", " ")}
                          </Button>
                        </form>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-muted-foreground">
                    Website enquiry without an account — reply by email to the address captured in the audit log.
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
