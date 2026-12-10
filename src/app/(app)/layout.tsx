import { requireBusiness } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { openAlerts } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireBusiness();
  const alerts = await openAlerts(ctx.business.id).catch(() => []);
  const lowStockCount = alerts.filter((a) => a.type === "low_stock").length;
  const expiringCount = alerts.filter((a) => a.type === "expiring").length;

  return (
    <AppShell
      businessName={ctx.business.name}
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
      verified={Boolean(ctx.user.email_verified_at)}
    >
      {children}
    </AppShell>
  );
}
