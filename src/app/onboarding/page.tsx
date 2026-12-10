import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, listMemberships } from "@/lib/auth";
import { OnboardingWizard } from "@/components/onboarding/wizard";
import { logoutAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand-logo";

export const metadata = { title: "Set up your business" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/onboarding");
  const memberships = await listMemberships(user.id);
  if (memberships.length > 0) redirect("/dashboard");
  const params = await searchParams;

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
          <form action={logoutAction}>
            <Button variant="ghost" size="sm" type="submit">Sign out</Button>
          </form>
        </div>
      </header>

      <main className="container-page max-w-2xl py-10">
        <h1 className="text-2xl font-semibold tracking-tight">Set up your workspace</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          A few details and your inventory automation is live. Everything here can be changed later in Settings.
        </p>
        <div className="mt-8 card-surface p-6">
          <OnboardingWizard defaultName="" email={user.email} defaultPlan={params.plan} />
        </div>
      </main>
    </div>
  );
}
