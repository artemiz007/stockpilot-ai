import { subscriptionList } from "@/lib/admin-queries";
import { formatMoney } from "@/lib/domain";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { adminSetPlanAction } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Admin · Subscriptions" };
export const dynamic = "force-dynamic";

export default async function AdminSubscriptionsPage() {
  const subs = await subscriptionList();

  return (
    <div>
      <PageHeader
        title="Subscriptions"
        description="Trials, renewals, past-due accounts and cancellations. Card-backed subscriptions are driven by Paddle webhooks; manual changes here are for support cases."
      />

      <Card>
        <CardContent className="p-0">
          <Table>
            <THead>
              <TR>
                <TH>Business</TH>
                <TH>Plan</TH>
                <TH>Status</TH>
                <TH>Provider</TH>
                <TH>Period end</TH>
                <TH>Trial end</TH>
                <TH align="right">Actions</TH>
              </TR>
            </THead>
            <TBody>
              {subs.map((s) => (
                <TR key={s.id}>
                  <TD>
                    <p className="font-medium">{s.business_name}</p>
                    <p className="text-[11px] text-muted-foreground">{s.business_status}</p>
                  </TD>
                  <TD className="text-xs">
                    {s.plan_name}
                    <p className="text-muted-foreground">
                      {formatMoney(Number(s.billing_interval === "year" ? s.annual_price : s.monthly_price), s.currency || "USD")} / {s.billing_interval}
                    </p>
                  </TD>
                  <TD>
                    <Badge tone={s.status === "active" ? "success" : s.status === "trialing" ? "info" : s.status === "past_due" ? "danger" : "muted"}>
                      {s.status}
                    </Badge>
                    {s.cancel_at_period_end ? <p className="mt-1 text-[10px] text-warning">cancels at period end</p> : null}
                  </TD>
                  <TD className="text-xs text-muted-foreground">{s.provider}</TD>
                  <TD className="text-xs text-muted-foreground">{s.current_period_end ? formatDate(s.current_period_end) : "—"}</TD>
                  <TD className="text-xs text-muted-foreground">{s.trial_ends_at ? formatDate(s.trial_ends_at) : "—"}</TD>
                  <TD align="right">
                    <form action={adminSetPlanAction} className="flex items-center justify-end gap-1">
                      <input type="hidden" name="businessId" value={s.business_id} />
                      <input type="hidden" name="planCode" value={s.plan_code} />
                      <input type="hidden" name="interval" value={s.billing_interval} />
                      <input type="hidden" name="extendTrialDays" value="7" />
                      <Button type="submit" size="sm" variant="outline">Extend trial 7d</Button>
                    </form>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
