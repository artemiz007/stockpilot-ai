"use client";

import { useActionState } from "react";
import { saveAutomationRuleAction } from "@/app/actions/automations";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { Banner, SubmitButton } from "@/components/ui/feedback";

export type RuleCardProps = {
  kind: string;
  name: string;
  summary: string;
  cadence: string;
  fields: { key: string; label: string; hint?: string; min: number; max: number }[];
  config: Record<string, number>;
  enabled: boolean;
  /** Already formatted on the server, so server and browser render the same text. */
  lastRunLabel: string | null;
  canEdit: boolean;
};

export function RuleCard(props: RuleCardProps) {
  const [state, action] = useActionState(saveAutomationRuleAction, null);

  return (
    <Card className={props.enabled ? "border-primary/40" : undefined}>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div className="min-w-0">
          <CardTitle className="text-sm">{props.name}</CardTitle>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{props.summary}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Badge tone={props.enabled ? "default" : "muted"}>{props.enabled ? "On" : "Off"}</Badge>
          <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{props.cadence}</span>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
        {state?.ok ? <Banner tone="success">{state.message}</Banner> : null}

        <form action={action} className="space-y-3">
          <input type="hidden" name="kind" value={props.kind} />
          <Checkbox name="enabled" label="Run this rule" defaultChecked={props.enabled} disabled={!props.canEdit} />
          <div className="grid gap-2 sm:grid-cols-2">
            {props.fields.map((field) => (
              <Field key={field.key} label={field.label} hint={field.hint}>
                <Input
                  name={field.key}
                  type="number"
                  min={field.min}
                  max={field.max}
                  step="1"
                  defaultValue={props.config[field.key]}
                  disabled={!props.canEdit}
                />
              </Field>
            ))}
          </div>
          {props.canEdit ? <SubmitButton size="sm">Save rule</SubmitButton> : null}
          <p className="text-[11px] text-muted-foreground">
            {props.lastRunLabel ? `Last ran ${props.lastRunLabel}` : "Has not run yet."}
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
