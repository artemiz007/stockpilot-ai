"use client";

import { useActionState } from "react";
import { submitContact } from "@/app/actions/public";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Banner, SubmitButton } from "@/components/ui/feedback";

export function ContactForm() {
  const [state, action] = useActionState(submitContact, null);

  if (state?.ok) {
    return (
      <Banner tone="success">
        Thanks — your message is with our team. We reply to new enquiries within one business day. You can also email
        support@stockpilotai.trade directly.
      </Banner>
    );
  }

  return (
    <form action={action} className="space-y-4" data-reveal>
      {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name">
          <Input name="name" required placeholder="Aisha Rahman" autoComplete="name" />
        </Field>
        <Field label="Work email">
          <Input name="email" type="email" required placeholder="you@business.com" autoComplete="email" />
        </Field>
      </div>
      <Field label="Business name (optional)">
        <Input name="company" placeholder="Fresh Mart" autoComplete="organization" />
      </Field>
      <Field label="How can we help?">
        <Textarea name="message" required rows={5} placeholder="Tell us about your stores, product count and what you want to automate." />
      </Field>
      <SubmitButton>Send message</SubmitButton>
    </form>
  );
}
