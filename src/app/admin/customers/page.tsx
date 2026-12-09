import { customerList } from "@/lib/admin-queries";
import { listPlans } from "@/lib/billing";
import { setBusinessStatusAction, adminSetPlanAction } from "@/app/actions/admin";
import { formatMoney } from "@/lib/domain";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { Table, TBody, TD, TH, THead, TR, EmptyState } from "@/components/ui/table";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Admin · Workspaces" };
export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  const [customers, plans] = await Promise.all([customerList(), listPlans()]);

  return (
    <div>
      <PageHeader
        title="Workspaces"
        description="Every registered business, its owner, plan and status. Suspending an account immediately blocks workspace access while retaining data."
      />

      <Card>
        <CardContent className="p-0">
          {customers.length === 0 ? (
            <EmptyState title="No businesses yet" description="Businesses appear here as soon as someone completes onboarding." />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Business</TH>
                  <TH>Owner</TH>
                  <TH>Plan</TH>
                  <TH>Status</TH>
                  <TH align="right">Products</TH>
                  <TH>Registered</TH>
                  <TH align="right">Actions</TH>
                </TR>
              </THead>
              <TBody>
                {customers.map((c) => (
                  <TR key={c.id}>
                    <TD>
                      <p className="font-medium">{c.name}</p>
                      <p className="text-[11px] text-muted-foreground">{c.category} · {c.timezone} · {c.currency}</p>
                    </TD>
                    <TD className="text-xs">
                      <p>{c.owner_name || "—"}</p>
                      <p className="text-muted-foreground">{c.owner_email || "—"}</p>
                    </TD>
                    <TD className="text-xs">
                      <p>{c.plan_name || "none"}</p>
                      <p className="text-muted-foreground">
                        {c.subscription_status || "—"}
                        {c.subscription_status === "trialing" && c.trial_ends_at ? ` · ends ${formatDate(c.trial_ends_at)}` : ""}
                      </p>
                    </TD>
                    <TD>
                      <Badge tone={c.status === "active" ? "success" : c.status === "suspended" ? "danger" : "muted"}>{c.status}</Badge>
                    </TD>
                    <TD align="right" className="text-xs tabular-nums">{c.products}</TD>
                    <TD className="text-xs text-muted-foreground">{formatDate(c.created_at)}</TD>
                    <TD align="right">
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        <form action={setBusinessStatusAction}>
                          <input type="hidden" name="businessId" value={c.id} />
                          <input type="hidden" name="status" value={c.status === "active" ? "suspended" : "active"} />
                          <Button type="submit" size="sm" variant={c.status === "active" ? "outline" : "default"}>
                            {c.status === "active" ? "Suspend" : "Reactivate"}
                          </Button>
                        </form>
                        <form action={adminSetPlanAction} className="flex items-center gap-1">
                          <input type="hidden" name="businessId" value={c.id} />
                          <input type="hidden" name="extendTrialDays" value="0" />
                          <Select name="planCode" defaultValue={c.plan_code || "starter"} className="h-8 w-[112px] text-xs">
                            {plans.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
                          </Select>
                          <Select name="interval" defaultValue={c.billing_interval || "month"} className="h-8 w-[80px] text-xs">
                            <option value="month">month</option>
                            <option value="year">year</option>
                          </Select>
                          <Button type="submit" size="sm" variant="secondary">Set</Button>
                        </form>
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <p className="mt-3 text-[11px] text-muted-foreground">
        Changing a plan here updates entitlements immediately and is written to the audit log with your account. Prices shown to
        customers come from the plans table — edit them in Settings. Current starter price:{" "}
        {plans[0] ? formatMoney(plans[0].monthly_price, plans[0].currency) : "—"}.
      </p>
    </div>
  );
}
