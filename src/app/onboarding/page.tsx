import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, listMemberships } from "@/lib/auth";
import { sql } from "@/lib/db";
import { OnboardingWizard } from "@/components/onboarding/wizard";
import { logoutAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { BrandBadge } from "@/components/brand-logo";
import { ThemePicker } from "@/components/theme-picker";
import { ThemeToggle } from "@/components/theme-toggle";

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
    <div className="route-fade min-h-screen bg-background">
      <header className="glass-bar sticky top-0 z-40 border-b">
        <div className="container-page flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 font-semibold">
            <BrandBadge className="h-8 w-8" />
            <span className="font-display text-base">StockPilot <span className="text-primary">AI</span></span>
          </Link>
          <div className="flex items-center gap-1">
            <ThemePicker />
            <ThemeToggle />
            <form action={logoutAction}>
              <Button variant="ghost" size="sm" type="submit">Sign out</Button>
            </form>
          </div>
        </div>
      </header>

      <main className="container-page max-w-2xl py-10">
        <h1 className="text-2xl font-semibold tracking-tight" data-reveal>{adding ? "Add another business" : "Set up your workspace"}</h1>
        <p className="mt-1 text-sm text-muted-foreground" data-reveal>
          {adding
            ? "This business gets its own inventory, team and subscription. You can switch between them from the sidebar."
            : "A few details and your inventory automation is live. Everything here can be changed later in Settings."}
        </p>
        <div className="mt-8 card-surface spotlight p-6" data-reveal data-spotlight>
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
