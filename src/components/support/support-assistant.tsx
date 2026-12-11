"use client";

import { useActionState } from "react";
import { Send } from "lucide-react";
import { askSupportAssistantAction } from "@/app/actions/support";
import { Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/feedback";

export function SupportAssistant() {
  const [state, action] = useActionState(askSupportAssistantAction, null);

  return (
    <form action={action} className="form-scroll space-y-3">
      {state?.answer ? (
        <div className="rounded-lg border border-border bg-muted/40 p-3">
          <p className="whitespace-pre-wrap text-xs leading-relaxed">{state.answer}</p>
          {state.sources?.length ? (
            <p className="mt-2 text-[10px] text-muted-foreground">
              Sources: {state.sources.map((s) => s.question).join(" · ")}
            </p>
          ) : null}
          {state.escalate ? (
            <p className="mt-2 text-[10px] text-warning">This needs a human — open a ticket with the form beside this panel.</p>
          ) : null}
        </div>
      ) : null}
      <Textarea
        name="question"
        rows={4}
        required
        placeholder="e.g. How do I change my expiry alert intervals? / Why was I charged twice?"
      />
      <div className="flex items-center justify-between">
        <p className="text-[10px] text-muted-foreground">Billing and security questions are escalated automatically.</p>
        <SubmitButton size="sm">
          <Send className="h-3.5 w-3.5" /> Ask
        </SubmitButton>
      </div>
    </form>
  );
}
