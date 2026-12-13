import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, listMemberships } from "@/lib/auth";
import { sql } from "@/lib/db";
import { OnboardingWizard } from "@/components/onboarding/wizard";
import { logoutAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand-logo";

export const metadata = { title: "Set up your business" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ plan?: string; new?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/onboarding");
  const params = await searchParams;
  const adding = params.new === "1";
  const memberships = await listMemberships(user.id);
  if (memberships.length > 0 && !adding) redirect("/dashboard");
  const whatsappPlans = await sql<{ code: string }>(
    `select code from plans where is_active = true and whatsapp_enabled = true order by sort_order asc`,
  ).then((rows) => rows.map((row) => row.code));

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
        <h1 className="text-2xl font-semibold tracking-tight">{adding ? "Add another business" : "Set up your workspace"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {adding
            ? "This business gets its own inventory, team and subscription. You can switch between them from the sidebar."
            : "A few details and your inventory automation is live. Everything here can be changed later in Settings."}
        </p>
        <div className="mt-8 card-surface p-6">
          <OnboardingWizard
            defaultName=""
            email={user.email}
            defaultPlan={params.plan}
            whatsappPlans={whatsappPlans}
            adding={adding}
          />
        </div>
      </main>
    </div>
  );
}
