import { listMemberships, requireBusiness } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { openAlerts } from "@/lib/queries";
import { sqlOne } from "@/lib/db";
import { isDevTester } from "@/lib/dev-access";
import { listPlans } from "@/lib/billing";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireBusiness();
  const alerts = await openAlerts(ctx.business.id).catch(() => []);
  const lowStockCount = alerts.filter((a) => a.type === "low_stock").length;
  const expiringCount = alerts.filter((a) => a.type === "expiring").length;
  const pendingApprovals =
    ctx.membership.role === "owner"
      ? Number(
          (
            await sqlOne<{ count: string }>(
              `select count(*)::text as count from purchase_orders where business_id=$1 and status='pending_approval'`,
              [ctx.business.id],
            )
          )?.count ?? 0,
        )
      : 0;

  const memberships = await listMemberships(ctx.user.id);
  const businesses = memberships.map((m) => ({ id: m.business_id, name: m.business_name, role: m.role }));

  const devTester = isDevTester(ctx.user);
  let tierOptions: { code: string; name: string }[] = [];
  if (devTester) {
    tierOptions = (await listPlans()).map((plan) => ({ code: plan.code, name: plan.name }));
  }

  return (
    <AppShell
      businessName={ctx.business.name}
      businesses={businesses}
      currentBusinessId={ctx.business.id}
      userName={ctx.user.full_name}
      userEmail={ctx.user.email}
      role={ctx.membership.role}
      isSuperAdmin={ctx.user.is_super_admin}
      planName={ctx.entitlements.planName}
      planCode={ctx.entitlements.planCode}
      teamChatEnabled={ctx.entitlements.teamChat}
      access={ctx.entitlements.access}
      trialDaysLeft={ctx.entitlements.trialDaysLeft}
      unread={0}
      lowStockCount={lowStockCount}
      expiringCount={expiringCount}
      pendingApprovals={pendingApprovals}
      verified={Boolean(ctx.user.email_verified_at)}
      devTester={devTester}
      tierOptions={tierOptions}
    >
      {children}
    </AppShell>
  );
}
