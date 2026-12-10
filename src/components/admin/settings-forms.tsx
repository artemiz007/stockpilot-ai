"use client";

import { useActionState } from "react";
import { updatePlanAction, updatePlatformSettingsAction } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { Banner, SubmitButton } from "@/components/ui/feedback";

export function PlanEditor({ plan, subscribers }: { plan: any; subscribers: number }) {
  const [state, action] = useActionState(updatePlanAction, null);
  const saved = state?.saved;
  // Show the values the server just saved. A re-render alone keeps old checkbox state.
  const view = saved
    ? {
        ...plan,
        monthly_price: saved.monthly,
        annual_price: saved.annual,
        trial_days: saved.trialDays,
        product_limit: saved.productLimit,
        staff_limit: saved.staffLimit,
        team_chat_enabled: saved.teamChatEnabled,
        is_active: saved.isActive,
      }
    : plan;
  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
      {state?.ok ? <Banner tone="success">{state.message}</Banner> : null}
      <PlanEditorFields
        key={`${plan.id}-${saved?.at ?? plan.updated_at ?? ""}`}
        plan={view}
        subscribers={subscribers}
        action={action}
      />
    </div>
  );
}

function PlanEditorFields({
  plan,
  subscribers,
  action,
}: {
  plan: any;
  subscribers: number;
  action: (formData: FormData) => void;
}) {
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={plan.id} />
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">{plan.name}</p>
        <span className="text-[10px] text-muted-foreground">{subscribers} subscriber(s)</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Field label={`Monthly (${plan.currency || "USD"})`}><Input name="monthlyPrice" type="number" min="0" step="1" defaultValue={plan.monthly_price} /></Field>
        <Field label={`Annual (${plan.currency || "USD"})`}><Input name="annualPrice" type="number" min="0" step="1" defaultValue={plan.annual_price} /></Field>
        <Field label="Trial days"><Input name="trialDays" type="number" min="0" step="1" defaultValue={plan.trial_days} /></Field>
        <Field label="Product limit"><Input name="productLimit" type="number" min="0" step="1" defaultValue={plan.product_limit} /></Field>
        <Field label="Staff limit"><Input name="staffLimit" type="number" min="0" step="1" defaultValue={plan.staff_limit} /></Field>
        <div className="flex items-end pb-1">
          <Checkbox name="teamChatEnabled" label="Team chat" defaultChecked={plan.team_chat_enabled} />
        </div>
        <div className="flex items-end pb-1">
          <Checkbox name="isActive" label="Active" defaultChecked={plan.is_active} />
        </div>
      </div>
      <SubmitButton size="sm" variant="outline">Save {plan.name}</SubmitButton>
    </form>
  );
}

export function PlatformSettingsForm({
  platform,
  templates,
}: {
  platform: { name: string; supportEmail: string; defaultCurrency: string; defaultTimezone: string; trialDays: number };
  templates: { lowStockSubject: string; expirySubject: string; reportSubject: string; footer: string };
}) {
  const [state, action] = useActionState(updatePlatformSettingsAction, null);
  return (
    <form action={action} className="space-y-3">
      {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
      {state?.ok ? <Banner tone="success">{state.message}</Banner> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Platform name"><Input name="platformName" defaultValue={platform.name} /></Field>
        <Field label="Support email"><Input name="supportEmail" type="email" defaultValue={platform.supportEmail} /></Field>
        <Field label="Default currency"><Input name="defaultCurrency" defaultValue={platform.defaultCurrency} maxLength={3} /></Field>
        <Field label="Default timezone"><Input name="defaultTimezone" defaultValue={platform.defaultTimezone} /></Field>
        <Field label="Default trial days"><Input name="defaultTrialDays" type="number" min="0" defaultValue={platform.trialDays} /></Field>
      </div>

      <div className="space-y-2 rounded-lg border border-border p-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Notification templates</p>
        <Field label="Low stock subject"><Input name="lowStockSubject" defaultValue={templates.lowStockSubject} /></Field>
        <Field label="Expiry subject"><Input name="expirySubject" defaultValue={templates.expirySubject} /></Field>
        <Field label="Report subject"><Input name="reportSubject" defaultValue={templates.reportSubject} /></Field>
        <Field label="Footer line"><Textarea name="footer" rows={2} defaultValue={templates.footer} /></Field>
        <p className="text-[10px] text-muted-foreground">
          Templates support {"{{product}}"}, {"{{date}}"} and {"{{business}}"} placeholders and are applied to outbound subject lines.
        </p>
      </div>

      <SubmitButton>Save platform settings</SubmitButton>
    </form>
  );
}
