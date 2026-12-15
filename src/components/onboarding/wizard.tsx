"use client";

import { useActionState, useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { completeOnboardingAction } from "@/app/actions/onboarding";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { Banner } from "@/components/ui/feedback";
import { cn } from "@/lib/utils";

const CATEGORIES = [
  { value: "grocery", label: "Grocery store" },
  { value: "supermarket", label: "Supermarket" },
  { value: "restaurant", label: "Restaurant" },
  { value: "cafeteria", label: "Cafeteria" },
  { value: "cloud_kitchen", label: "Cloud kitchen" },
  { value: "warehouse", label: "Warehouse" },
  { value: "food_distributor", label: "Food distributor" },
  { value: "retail", label: "Retail" },
  { value: "other", label: "Other" },
];

const TIMEZONES = ["Asia/Dubai", "Asia/Riyadh", "Asia/Qatar", "Asia/Kuwait", "Asia/Karachi", "Asia/Kolkata", "Europe/London", "UTC"];
const CURRENCIES = ["AED", "SAR", "QAR", "KWD", "USD", "EUR", "GBP", "INR"];
const PLANS = [
  { code: "starter", label: "Starter — 100 products, alerts" },
  { code: "business", label: "Business — 1,000 products, AI + WhatsApp" },
  { code: "professional", label: "Professional — 10,000 products, advanced analytics" },
];

const STEPS = ["Business", "Inventory & alerts", "Plan"];

export function OnboardingWizard({
  defaultName,
  email,
  defaultPlan,
  whatsappPlans,
  adding = false,
}: {
  defaultName: string;
  email: string;
  defaultPlan?: string;
  whatsappPlans: string[];
  adding?: boolean;
}) {
  const [state, action] = useActionState(completeOnboardingAction, null);
  const [step, setStep] = useState(0);
  const [planCode, setPlanCode] = useState(defaultPlan || "business");
  const [whatsappEnabled, setWhatsappEnabled] = useState(false);
  const whatsappAllowed = whatsappPlans.includes(planCode);
  const planLabel = (PLANS.find((p) => p.code === planCode)?.label ?? planCode).split(" — ")[0];
  const [expiryDays, setExpiryDays] = useState("30,14,7,3,0");
  const [businessName, setBusinessName] = useState(defaultName);
  const [clientError, setClientError] = useState<string | null>(null);

  // Every step stays mounted so the whole form submits at once, which means a
  // `required` attribute on a hidden step would block submission silently.
  function goNext() {
    if (step === 0 && businessName.trim().length < 2) {
      setClientError("Enter your business name (at least 2 characters).");
      return;
    }
    setClientError(null);
    setStep((s) => Math.min(2, s + 1));
  }

  return (
    <div className="space-y-6">
      <ol className="flex items-center gap-2 text-xs">
        {STEPS.map((label, index) => (
          <li key={label} className="flex items-center gap-2">
            <span
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-semibold",
                index < step
                  ? "border-primary bg-primary text-primary-foreground"
                  : index === step
                    ? "border-primary text-primary"
                    : "border-border text-muted-foreground",
              )}
            >
              {index < step ? <Check className="h-3 w-3" /> : index + 1}
            </span>
            <span className={index === step ? "font-medium" : "text-muted-foreground"}>{label}</span>
            {index < STEPS.length - 1 ? <span className="mx-1 h-px w-6 bg-border" /> : null}
          </li>
        ))}
      </ol>

      <form action={action} className="space-y-5">
        {adding ? <input type="hidden" name="newBusiness" value="1" /> : null}
        {clientError || state?.error ? <Banner tone="danger">{clientError ?? state?.error}</Banner> : null}

        <div className={step === 0 ? "space-y-4" : "hidden"}>
          <Field label="Business name">
            <Input
              name="businessName"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Fresh Mart"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Business type">
              <Select name="category" defaultValue="grocery">
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Country">
              <Select name="country" defaultValue="US">
                <option value="US">United States</option>
                <option value="GB">United Kingdom</option>
                <option value="CA">Canada</option>
                <option value="AU">Australia</option>
                <option value="DE">Germany</option>
                <option value="FR">France</option>
                <option value="AE">United Arab Emirates</option>
                <option value="SA">Saudi Arabia</option>
                <option value="QA">Qatar</option>
                <option value="KW">Kuwait</option>
                <option value="BH">Bahrain</option>
                <option value="OM">Oman</option>
                <option value="IN">India</option>
                <option value="OT">Other</option>
              </Select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Timezone" hint="Used for daily reports and alert scheduling.">
              <Select name="timezone" defaultValue="UTC">
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>{tz}</option>
                ))}
              </Select>
            </Field>
            <Field label="Currency">
              <Select name="currency" defaultValue="USD">
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Contact phone (optional)">
              <Input name="contactPhone" placeholder="+1 555 000 0000" />
            </Field>
            <Field label="Address (optional)">
              <Input name="address" placeholder="123 Market Street" />
            </Field>
          </div>
          <p className="text-xs text-muted-foreground">Account email: {email}</p>
        </div>

        <div className={step === 1 ? "space-y-4" : "hidden"}>
          <Field label="Expiry alert schedule (days before expiry)" hint="Comma-separated. Default: 30, 14, 7, 3 and on the expiry day.">
            <Input name="expiryAlertDays" value={expiryDays} onChange={(e) => setExpiryDays(e.target.value)} />
          </Field>
          <div className="space-y-2.5 rounded-lg border border-border p-4">
            <Checkbox name="lowStockEmail" label="Email me when a product reaches its minimum stock level" defaultChecked />
            <Checkbox name="expiryEmail" label="Email me about batches approaching or past expiry" defaultChecked />
            <Checkbox
              name="whatsappEnabled"
              checked={whatsappAllowed && whatsappEnabled}
              disabled={!whatsappAllowed}
              onChange={(e) => setWhatsappEnabled(e.target.checked)}
              label="Send alerts to WhatsApp as well (plan dependent)"
            />
            {!whatsappAllowed ? (
              <p className="pl-6 text-[11px] leading-relaxed text-muted-foreground">
                The {planLabel} plan does not include WhatsApp, so it cannot be turned on here. Choose Business or
                Professional on the next step to use it.
              </p>
            ) : null}
            <Field
              label="WhatsApp number"
              className="pt-1"
              hint={whatsappAllowed ? undefined : `The ${planLabel} plan does not include WhatsApp.`}
            >
              <Input name="whatsappNumber" placeholder="+1 555 000 0000" disabled={!whatsappAllowed} />
            </Field>
          </div>
          <div className="rounded-lg border border-border p-4">
            <Checkbox
              name="seedSampleData"
              defaultChecked
              label="Add a sample catalogue (12 products with batches, expiry dates and history) — helps you explore before importing your own data"
            />
          </div>
          <Field label="Import later" hint="After onboarding, go to Inventory → Import to upload your CSV or Excel-exported file.">
            <div className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
              Columns: name, sku, barcode, category, unit, purchase_price, selling_price, quantity, min_stock, max_stock,
              supplier, location, track_expiry, expiry_date, batch_number
            </div>
          </Field>
        </div>

        <div className={step === 2 ? "space-y-4" : "hidden"}>
          <Field label="Starting plan">
            <Select name="planCode" value={planCode} onChange={(e) => setPlanCode(e.target.value)}>
              {PLANS.map((p) => (
                <option key={p.code} value={p.code}>{p.label}</option>
              ))}
            </Select>
          </Field>
          <Banner tone="info">
            Every plan starts with a 14-day free trial — no card required. You can change or cancel at any time from Billing.
            Plan limits (products and staff) are enforced immediately.
          </Banner>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li>• Alerts and reports start working the moment onboarding finishes.</li>
            <li>• Card payments are handled by Paddle, our merchant of record; every invoice is downloadable from Billing.</li>
            <li>• Your data stays isolated per business, enforced server-side.</li>
          </ul>
        </div>

        <div className="flex items-center justify-between pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setClientError(null);
              setStep((s) => Math.max(0, s - 1));
            }}
            disabled={step === 0}
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          {step < 2 ? (
            <Button type="button" onClick={goNext}>
              Continue <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button type="submit">{adding ? "Create business" : "Create workspace"}</Button>
          )}
        </div>
      </form>
    </div>
  );
}
