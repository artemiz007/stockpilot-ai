"use client";

import { useActionState } from "react";
import { updateSettingsAction } from "@/app/actions/settings";
import { Card } from "@/components/ui/card";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { Banner, SubmitButton } from "@/components/ui/feedback";

const TIMEZONES = ["Asia/Dubai", "Asia/Riyadh", "Asia/Qatar", "Asia/Kuwait", "Asia/Bahrain", "Asia/Muscat", "Asia/Karachi", "Asia/Kolkata", "Europe/London", "UTC"];
const CURRENCIES = ["AED", "SAR", "QAR", "KWD", "USD", "EUR", "GBP", "INR"];
const CATEGORIES = ["grocery", "supermarket", "restaurant", "cafeteria", "cloud_kitchen", "warehouse", "food_distributor", "retail", "other"];

export function SettingsForm({
  business,
  prefs,
  whatsappAllowed,
  planName,
}: {
  business: { name: string; category: string; timezone: string; currency: string; tax_number: string | null; contact_email: string | null; contact_phone: string | null; address: string | null };
  whatsappAllowed: boolean;
  planName: string;
  prefs: {
    lowStockEmail: boolean;
    expiryEmail: boolean;
    reportEmail: boolean;
    whatsappEnabled: boolean;
    whatsappNumber: string;
    expiryAlertDays: string;
    dailySummary: boolean;
    weeklyReport: boolean;
    monthlyReport: boolean;
    reportTime: string;
  };
}) {
  const [state, action] = useActionState(updateSettingsAction, null);

  return (
    <form action={action} className="form-scroll space-y-5">
      {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
      {state?.ok ? <Banner tone="success">{state.message}</Banner> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Business name"><Input name="name" defaultValue={business.name} required /></Field>
        <Field label="Business type">
          <Select name="category" defaultValue={business.category}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace("_", " ")}</option>)}
          </Select>
        </Field>
        <Field label="Contact email"><Input name="contactEmail" type="email" defaultValue={business.contact_email ?? ""} /></Field>
        <Field label="Contact phone"><Input name="contactPhone" defaultValue={business.contact_phone ?? ""} /></Field>
        <Field label="Address" className="sm:col-span-2"><Input name="address" defaultValue={business.address ?? ""} /></Field>
        <Field label="Timezone" hint="Scheduled jobs and report times use this timezone.">
          <Select name="timezone" defaultValue={business.timezone}>
            {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
          </Select>
        </Field>
        <Field label="Currency">
          <Select name="currency" defaultValue={business.currency}>
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </Field>
        <Field
          label="TRN / tax number (buyer)"
          hint="Your Tax Registration Number, printed on StockPilot invoices as the buyer. VAT is applied at StockPilot's platform rate and cannot be changed here."
        >
          <Input name="taxNumber" defaultValue={business.tax_number ?? ""} placeholder="100123456700003" />
        </Field>
      </div>

      <div className="rounded-lg border border-border p-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Expiry & stock alerts</p>
        <Field label="Expiry alert days" hint="Comma separated, days before expiry. Each threshold alerts once per batch.">
          <Input name="expiryAlertDays" defaultValue={prefs.expiryAlertDays} />
        </Field>
        <div className="mt-3 space-y-2">
          <Checkbox name="lowStockEmail" defaultChecked={prefs.lowStockEmail} label="Email me when a product reaches its minimum level" />
          <Checkbox name="expiryEmail" defaultChecked={prefs.expiryEmail} label="Email me about approaching and expired batches" />
          <Checkbox name="reportEmail" defaultChecked={prefs.reportEmail} label="Email scheduled reports" />
          <Checkbox
            name="whatsappEnabled"
            defaultChecked={prefs.whatsappEnabled && whatsappAllowed}
            disabled={!whatsappAllowed}
            label="Send alerts and reports to WhatsApp (Business plan and above)"
          />
          {!whatsappAllowed ? (
            <p className="pl-6 text-[11px] leading-relaxed text-muted-foreground">
              Your {planName} plan does not include WhatsApp, so it cannot be turned on here. Upgrade your plan to use it.
            </p>
          ) : null}
        </div>
        <div className="mt-3">
          <Field
            label="WhatsApp number"
            hint={whatsappAllowed ? "Include country code, e.g. +971501234567." : `Your ${planName} plan does not include WhatsApp.`}
          >
            <Input name="whatsappNumber" defaultValue={prefs.whatsappNumber} placeholder="+971 50 123 4567" disabled={!whatsappAllowed} />
          </Field>
        </div>
      </div>

      <div className="rounded-lg border border-border p-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Scheduled reports</p>
        <div className="space-y-2">
          <Checkbox name="dailySummary" defaultChecked={prefs.dailySummary} label="Daily summary — low stock, expiry, movements" />
          <Checkbox name="weeklyReport" defaultChecked={prefs.weeklyReport} label="Weekly overview — wastage and reorder recommendations" />
          <Checkbox name="monthlyReport" defaultChecked={prefs.monthlyReport} label="Monthly valuation — stock value and expiry losses" />
        </div>
        <div className="mt-3 max-w-[180px]">
          <Field label="Delivery time">
            <Input name="reportTime" type="time" defaultValue={prefs.reportTime} />
          </Field>
        </div>
      </div>

      <Card className="border-dashed bg-muted/30 p-3 text-[11px] leading-relaxed text-muted-foreground">
        Notification channels activate automatically when their credentials exist on the server: <code>RESEND_API_KEY</code> +{" "}
        <code>EMAIL_FROM</code> for email, <code>WHATSAPP_TOKEN</code> + <code>WHATSAPP_PHONE_NUMBER_ID</code> for WhatsApp.
        Until then, in-app notifications and the notification log still record every alert.
      </Card>

      <SubmitButton>Save settings</SubmitButton>
    </form>
  );
}
