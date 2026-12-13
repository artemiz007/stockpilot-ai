import { requireBusiness } from "@/lib/auth";
import { sqlOne } from "@/lib/db";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SettingsForm } from "@/components/settings/settings-form";
import { AccountForms } from "@/components/settings/account-forms";
import { Banner } from "@/components/ui/feedback";
import { TestNotificationButton } from "@/components/settings/test-notification";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export const metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const ctx = await requireBusiness();
  const prefs = await sqlOne<any>(`select * from notification_preferences where business_id=$1`, [ctx.business.id]);
  const isOwner = ctx.membership.role === "owner";

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Settings"
        description="Business profile, alert schedule and notification preferences. Timezones control when scheduled jobs run."
      />

      {!isOwner ? (
        <Banner tone="info" className="mb-4">
          You are signed in as staff. Business settings are read-only for your role — ask the owner to make changes.
        </Banner>
      ) : null}

      <div className="space-y-4">
        {isOwner ? (
          <Card>
            <CardHeader>
              <CardTitle>Business & notifications</CardTitle>
            </CardHeader>
            <CardContent>
              <SettingsForm
                business={ctx.business}
                whatsappAllowed={ctx.entitlements.whatsappEnabled}
                planName={ctx.entitlements.planName}
                prefs={{
                  lowStockEmail: prefs?.low_stock_email ?? true,
                  expiryEmail: prefs?.expiry_email ?? true,
                  reportEmail: prefs?.report_email ?? true,
                  whatsappEnabled: prefs?.whatsapp_enabled ?? false,
                  whatsappNumber: prefs?.whatsapp_number ?? "",
                  expiryAlertDays: (prefs?.expiry_alert_days ?? [30, 14, 7, 3, 0]).join(","),
                  dailySummary: prefs?.daily_summary ?? true,
                  weeklyReport: prefs?.weekly_report ?? true,
                  monthlyReport: prefs?.monthly_report ?? true,
                  reportTime: prefs?.report_time ?? "08:00",
                }}
              />
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader><CardTitle>Business profile</CardTitle></CardHeader>
            <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
              {[
                ["Business", ctx.business.name],
                ["Category", ctx.business.category],
                ["Timezone", ctx.business.timezone],
                ["Currency", ctx.business.currency],
                ["Contact", ctx.business.contact_email || "—"],
                ["Address", ctx.business.address || "—"],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg border border-border p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{k}</p>
                  <p className="mt-0.5 text-sm">{v}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Notification test</CardTitle>
            <TestNotificationButton />
          </CardHeader>
          <CardContent className="text-xs leading-relaxed text-muted-foreground">
            Sends a test through in-app, email and — when it is enabled in settings — WhatsApp. The result under the
            button shows each channel's real outcome, and failures are recorded with the exact provider response so you
            can tell “not configured” apart from “delivery failed”.
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Your profile</CardTitle></CardHeader>
          <CardContent>
            <AccountForms
              fullName={ctx.user.full_name}
              email={ctx.user.email}
              verified={Boolean(ctx.user.email_verified_at)}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Data & compliance</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-xs leading-relaxed text-muted-foreground">
            <p>Your inventory data belongs to you. Export it at any time — no approval needed, no lock-in.</p>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <a href="/api/inventory/export" download>Export products (CSV)</a>
              </Button>
              <Button asChild size="sm" variant="outline">
                <a href="/api/inventory/export?dataset=transactions" download>Export stock ledger (CSV)</a>
              </Button>
              <Button asChild size="sm" variant="ghost">
                <Link href="/support">Request data deletion</Link>
              </Button>
            </div>
            <p>
              Scheduled automation (expiry scan, low stock, reports) runs server-side in {ctx.business.timezone}; it does not
              depend on anyone keeping the dashboard open.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
