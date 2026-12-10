import { sql } from "@/lib/db";
import { updateQuoteStatusAction } from "@/app/actions/quotes";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatMoney } from "@/lib/domain";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Admin · Plan quotes" };
export const dynamic = "force-dynamic";

export default async function AdminQuotesPage() {
  const quotes = await sql<any>(
    `select id, contact_name, email, business_name, products, seats, months, features, monthly::text, total::text, message, status, created_at
     from plan_quotes order by case status when 'new' then 0 when 'contacted' then 1 else 2 end, created_at desc limit 200`,
  );
  const open = quotes.filter((quote) => quote.status !== "closed").length;

  return (
    <div>
      <PageHeader
        title="Plan quotes"
        description={`Custom plan requests from the pricing page. ${open} still open. Each row shows the numbers the customer built and the price the calculator gave.`}
      />

      <Card>
        <CardContent className="p-0">
          {quotes.length === 0 ? (
            <EmptyState
              title="No quote requests yet"
              description="When a visitor builds a custom plan on the pricing page, the request appears here and an email goes to the platform inbox."
            />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Contact</TH>
                  <TH>Plan asked for</TH>
                  <TH align="right">Monthly</TH>
                  <TH align="right">Total</TH>
                  <TH>Status</TH>
                  <TH align="right">Actions</TH>
                </TR>
              </THead>
              <TBody>
                {quotes.map((quote: any) => (
                  <TR key={quote.id}>
                    <TD>
                      <p className="font-medium">{quote.business_name || quote.contact_name}</p>
                      <p className="text-[11px] text-muted-foreground">{quote.contact_name} · {quote.email}</p>
                      {quote.message ? <p className="mt-1 max-w-md text-[11px] text-muted-foreground">{quote.message}</p> : null}
                    </TD>
                    <TD className="text-[11px]">
                      <p>{Number(quote.products).toLocaleString()} products · {Number(quote.seats)} seat(s)</p>
                      <p className="text-muted-foreground">{Number(quote.months)} month(s) · {(quote.features ?? []).join(", ") || "core only"}</p>
                      <p className="text-muted-foreground">{formatDate(quote.created_at)}</p>
                    </TD>
                    <TD align="right" className="tabular-nums">{formatMoney(Number(quote.monthly), "USD")}</TD>
                    <TD align="right" className="tabular-nums">{formatMoney(Number(quote.total), "USD")}</TD>
                    <TD>
                      <Badge tone={quote.status === "new" ? "warning" : quote.status === "contacted" ? "info" : "muted"}>
                        {quote.status}
                      </Badge>
                    </TD>
                    <TD align="right">
                      <span className="inline-flex gap-1">
                        {quote.status !== "contacted" ? (
                          <form action={updateQuoteStatusAction}>
                            <input type="hidden" name="id" value={quote.id} />
                            <input type="hidden" name="status" value="contacted" />
                            <Button type="submit" size="sm" variant="ghost">Contacted</Button>
                          </form>
                        ) : null}
                        {quote.status !== "closed" ? (
                          <form action={updateQuoteStatusAction}>
                            <input type="hidden" name="id" value={quote.id} />
                            <input type="hidden" name="status" value="closed" />
                            <Button type="submit" size="sm" variant="ghost">Close</Button>
                          </form>
                        ) : null}
                      </span>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
