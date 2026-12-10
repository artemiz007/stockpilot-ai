import { getSetting } from "@/lib/audit";
import { listPlans } from "@/lib/billing";
import { platformOverview } from "@/lib/admin-queries";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PlanEditor, PlatformSettingsForm } from "@/components/admin/settings-forms";

export const metadata = { title: "Admin · Settings" };
export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const [plans, platform, templates, overview] = await Promise.all([
    listPlans(),
    getSetting<any>("platform"),
    getSetting<any>("notification_templates"),
    platformOverview(),
  ]);

  return (
    <div>
      <PageHeader
        title="Platform settings"
        description="Pricing, plan limits and notification templates are stored in the database — changing them here changes what customers see and what limits are enforced."
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Plan pricing & limits</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {plans.map((plan) => (
              <PlanEditor key={plan.id} plan={plan} subscribers={overview.distribution.find((d) => d.code === plan.code)?.subscribers ?? 0} />
            ))}
            <p className="text-[10px] leading-relaxed text-muted-foreground">
              Team chat is a setting on each plan. It turns the Team chat menu on for that plan, and adds or removes
              &quot;Team chat&quot; on its pricing card.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Platform & templates</CardTitle></CardHeader>
          <CardContent>
            <PlatformSettingsForm
              platform={{
                name: platform?.name || "StockPilot AI",
                supportEmail: platform?.supportEmail || "support@stockpilotai.trade",
                defaultCurrency: platform?.defaultCurrency || "AED",
                defaultTimezone: platform?.defaultTimezone || "Asia/Dubai",
                trialDays: platform?.trialDays ?? 14,
              }}
              templates={{
                lowStockSubject: templates?.lowStockSubject || "Low stock: {{product}}",
                expirySubject: templates?.expirySubject || "Expiry alert: {{product}}",
                reportSubject: templates?.reportSubject || "StockPilot AI report — {{date}}",
                footer: templates?.footer || "",
              }}
            />
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader><CardTitle>Roles and access</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>Super-admin access is a flag on the user row (<code>users.is_super_admin</code>), verified on the server for every admin page and action.</p>
          <p>Grant or revoke it with the maintenance script: <code>bun run scripts/create-admin.ts you@example.com</code>.</p>
          <p>Support replies are attributed to your admin account in the audit log.</p>
        </CardContent>
      </Card>
    </div>
  );
}
