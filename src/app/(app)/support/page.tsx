import Link from "next/link";
import { BookOpen, LifeBuoy, Ticket } from "lucide-react";
import { requireBusiness } from "@/lib/auth";
import { sql } from "@/lib/db";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { SupportAssistant } from "@/components/support/support-assistant";
import { TicketForm } from "@/components/support/ticket-form";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Support" };
export const dynamic = "force-dynamic";

export default async function SupportPage() {
  const ctx = await requireBusiness();
  const [tickets, faqs] = await Promise.all([
    sql<any>(
      `select t.id, t.subject, t.category, t.status, t.priority, t.escalated, t.created_at,
              (select count(*) from support_messages m where m.ticket_id=t.id)::int as messages
       from support_tickets t where t.business_id=$1 order by t.created_at desc limit 20`,
      [ctx.business.id],
    ),
    sql<any>(`select slug, question, answer, category from faq_articles where is_public=true order by sort_order asc limit 12`),
  ]);

  return (
    <div>
      <PageHeader
        title="Support"
        description="Start with the assistant — it answers from our knowledge base and escalates billing, security and unresolved technical issues to a human."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/help"><BookOpen className="h-4 w-4" /> Help center</Link>
          </Button>
        }
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><LifeBuoy className="h-3.5 w-3.5" /> Support assistant</CardTitle></CardHeader>
          <CardContent><SupportAssistant /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Ticket className="h-3.5 w-3.5" /> Open a ticket</CardTitle></CardHeader>
          <CardContent><TicketForm /></CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader><CardTitle>Your tickets</CardTitle></CardHeader>
        <CardContent className="p-0">
          {tickets.length === 0 ? (
            <EmptyState title="No tickets yet" description="If the assistant cannot resolve an issue, open a ticket and a specialist will respond within one business day." />
          ) : (
            <Table>
              <THead>
                <TR><TH>Subject</TH><TH>Category</TH><TH>Status</TH><TH>Priority</TH><TH>Opened</TH></TR>
              </THead>
              <TBody>
                {tickets.map((t) => (
                  <TR key={t.id}>
                    <TD>
                      <Link href={`/support/${t.id}`} className="font-medium hover:text-primary">{t.subject}</Link>
                      <p className="text-[11px] text-muted-foreground">{t.messages} {t.messages === 1 ? "message" : "messages"}{t.escalated ? " · escalated" : ""}</p>
                    </TD>
                    <TD className="text-xs capitalize text-muted-foreground">{t.category}</TD>
                    <TD><Badge tone={t.status === "closed" || t.status === "resolved" ? "muted" : t.status === "open" ? "info" : "warning"}>{t.status.replace("_", " ")}</Badge></TD>
                    <TD className="text-xs capitalize">{t.priority}</TD>
                    <TD className="text-xs text-muted-foreground">{formatDateTime(t.created_at)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader><CardTitle>Knowledge base</CardTitle></CardHeader>
        <CardContent className="divide-y divide-border">
          {faqs.map((faq) => (
            <details key={faq.slug} className="group py-2.5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm">
                {faq.question}
                <span className="text-muted-foreground transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{faq.answer}</p>
            </details>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
