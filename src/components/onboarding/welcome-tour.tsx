"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CalendarClock,
  PackagePlus,
  ScanBarcode,
  Sparkles,
  CheckCircle2,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand-logo";
import { cn } from "@/lib/utils";

type Step = {
  title: string;
  body: string;
  icon: LucideIcon;
};

/**
 * Welcome screen + short tutorial shown right after onboarding or a successful
 * payment. It is opened by a URL flag so a refresh does not bring it back: the
 * page passes `show` and the component clears the flag when it closes.
 */
export function WelcomeTour({
  userName,
  businessName,
  planName,
  paid = false,
  returnTo = "/dashboard",
}: {
  userName: string;
  businessName: string;
  planName: string;
  paid?: boolean;
  returnTo?: string;
}) {
  const router = useRouter();
  const cardRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [visible, setVisible] = useState(true);

  const firstName = userName.trim().split(" ")[0] || "there";
  const steps: Step[] = [
    {
      title: paid ? `Payment received — welcome aboard, ${firstName}!` : `Welcome aboard, ${firstName}!`,
      body: paid
        ? `${businessName} is now on the ${planName} plan. Everything is active: inventory, expiry checks, alerts and reports.`
        : `${businessName} is ready to use. Add your stock, record movements and the system takes care of expiry checks, alerts and reports for you.`,
      icon: paid ? CheckCircle2 : Sparkles,
    },
    {
      title: "Your dashboard at a glance",
      body: "The cards at the top show inventory value, low stock, expiring batches and wastage. The tables below list what needs your attention first.",
      icon: BarChart3,
    },
    {
      title: "Add or import your products",
      body: "Open Inventory → Add product for one item, or Inventory → Import to upload a CSV from Excel or Google Sheets. Sample products are already loaded if you chose that during setup.",
      icon: PackagePlus,
    },
    {
      title: "Record every stock movement",
      body: "Use Stock movements to log receipts, sales, damaged goods and adjustments. Each entry builds an audit trail and keeps the dashboard numbers correct.",
      icon: ScanBarcode,
    },
    {
      title: "Catch expiry and low stock early",
      body: "Set a minimum stock level on each product. Expiry dates and low stock appear in the sidebar with counts, and alerts go out by email or WhatsApp on your plan.",
      icon: CalendarClock,
    },
    {
      title: "Ask the AI assistant",
      body: "Not sure what to order? Open AI assistant and ask a plain question, such as “What should I purchase tomorrow?”. It answers from your own stock data.",
      icon: Sparkles,
    },
    {
      title: "You're all set",
      body: paid
        ? "You can change every setting later, and Billing has your plan and invoices. Press Start exploring to see your plan."
        : "You can change every setting later, and Billing has your plan and invoices. Press Start exploring to open the dashboard.",
      icon: CheckCircle2,
    },
  ];

  const isFirst = step === 0;
  const isLast = step === steps.length - 1;
  const current = steps[step];
  const Icon = current.icon;

  // Closing removes the URL flag so a refresh or a back-navigation does not
  // show the welcome screen again.
  function close() {
    setVisible(false);
    router.replace(returnTo);
  }

  function next() {
    if (isLast) {
      close();
      return;
    }
    setStep((s) => Math.min(steps.length - 1, s + 1));
  }

  function previous() {
    setStep((s) => Math.max(0, s - 1));
  }

  useEffect(() => {
    if (!visible) return;
    cardRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        close();
      } else if (event.key === "ArrowRight") {
        next();
      } else if (event.key === "ArrowLeft") {
        previous();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, step]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="overlay-fade absolute inset-0 bg-black/60 backdrop-blur-sm" aria-hidden />

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-tour-title"
        tabIndex={-1}
        className="card-surface relative w-full max-w-lg p-6 shadow-2xl focus:outline-none"
      >
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <BrandMark className="h-4 w-4" />
            </span>
            StockPilot <span className="text-primary">AI</span>
          </span>
          <span className="text-[11px] text-muted-foreground">
            Step {step + 1} of {steps.length}
          </span>
        </div>

        <div className="mt-6 space-y-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary">
            <Icon className="h-5 w-5" />
          </span>
          <h2 id="welcome-tour-title" className="text-lg font-semibold tracking-tight">
            {current.title}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">{current.body}</p>
        </div>

        <div className="mt-6 flex items-center gap-1.5" aria-hidden>
          {steps.map((item, index) => (
            <span
              key={item.title}
              className={cn(
                "h-1.5 rounded-full transition-all",
                index === step ? "w-5 bg-primary" : index < step ? "w-1.5 bg-primary/50" : "w-1.5 bg-border",
              )}
            />
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <Button type="button" variant="ghost" size="sm" onClick={close}>
            Skip tour
          </Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={previous} disabled={isFirst}>
              <ArrowLeft className="h-3.5 w-3.5" /> Previous
            </Button>
            <Button type="button" size="sm" onClick={next}>
              {isLast ? "Start exploring" : "Next"} <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
