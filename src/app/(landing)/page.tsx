import type { Metadata } from "next";
import { LandingPage, type LandingPlan } from "@/components/landing/landing-page";
import { getCurrentUser } from "@/lib/auth";
import { listPlans } from "@/lib/billing";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Stop Counting Stock. Start Knowing It.",
  description:
    "Precision AI inventory and expiry operating system for cloud kitchens, restaurants, specialty grocers and cold warehouses.",
  path: "/",
  image: "/og/home.png",
});

export default async function HomePage() {
  const rawPlans = await listPlans().catch(() => []);
  const plans: LandingPlan[] = rawPlans.map((plan: any) => ({
    code: String(plan.code),
    name: String(plan.name),
    description: String(plan.description ?? ""),
    monthly_price: Number(plan.monthly_price),
    annual_price: Number(plan.annual_price),
    currency: String(plan.currency || "USD").toUpperCase(),
    product_limit: Number(plan.product_limit ?? 0),
    staff_limit: Number(plan.staff_limit ?? 0),
    trial_days: Number(plan.trial_days ?? 14),
    features: Array.isArray(plan.features) ? plan.features.filter((f: unknown): f is string => typeof f === "string") : [],
  }));

  let signedIn = false;
  try {
    signedIn = Boolean(await getCurrentUser());
  } catch {
    signedIn = false;
  }

  return <LandingPage plans={plans} signedIn={signedIn} />;
}
