import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, listMemberships } from "@/lib/auth";
import { AccountForms } from "@/components/settings/account-forms";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { logoutAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand-logo";

export const metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

/**
 * Personal account page. Deliberately does not require a business, so a new
 * signup, an invited staff member or a platform admin can always change their
 * own password before/without completing onboarding.
 */
export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");

  const memberships = await listMemberships(user.id);
  const backHref = user.is_super_admin ? "/admin" : memberships.length > 0 ? "/dashboard" : "/onboarding";
  const backLabel = user.is_super_admin ? "Admin console" : memberships.length > 0 ? "Dashboard" : "Continue setup";

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="container-page flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <BrandMark className="h-[18px] w-[18px]" />
            </span>
            StockPilot <span className="text-primary">AI</span>
          </Link>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link href={backHref}>{backLabel}</Link>
            </Button>
            <form action={logoutAction}>
              <Button variant="ghost" size="sm" type="submit">Sign out</Button>
            </form>
          </div>
        </div>
      </header>

      <main className="container-page max-w-2xl py-10">
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your sign-in details and password. Business-wide settings live under Settings.
        </p>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Profile & password</CardTitle>
          </CardHeader>
          <CardContent>
            <AccountForms
              fullName={user.full_name}
              email={user.email}
              verified={Boolean(user.email_verified_at)}
            />
          </CardContent>
        </Card>

        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
          Changing your password signs you out of every device; you will be asked to sign in again.
          {memberships.length > 0 ? " Business settings are under Settings in the sidebar." : null}
        </p>
      </main>
    </div>
  );
}
