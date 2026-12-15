"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, registerAction, forgotPasswordAction, resetPasswordAction } from "@/app/actions/auth";
import { Field, Input } from "@/components/ui/field";
import { Banner, SubmitButton } from "@/components/ui/feedback";

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState(loginAction, null);
  return (
    <form action={action} className="space-y-4" data-reveal>
      {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <Field label="Email">
        <Input name="email" type="email" required autoComplete="email" placeholder="you@business.com" />
      </Field>
      <Field label="Password">
        <Input name="password" type="password" required autoComplete="current-password" placeholder="••••••••" />
      </Field>
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-xs text-primary hover:underline">
          Forgot password?
        </Link>
      </div>
      <SubmitButton className="w-full">Sign in</SubmitButton>
    </form>
  );
}

export function RegisterForm({ plan }: { plan?: string }) {
  const [state, action] = useActionState(registerAction, null);
  return (
    <form action={action} className="space-y-4" data-reveal>
      {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
      {plan ? <input type="hidden" name="plan" value={plan} /> : null}
      <Field label="Full name">
        <Input name="fullName" required autoComplete="name" placeholder="Aisha Rahman" />
      </Field>
      <Field label="Work email">
        <Input name="email" type="email" required autoComplete="email" placeholder="you@business.com" />
      </Field>
      <Field label="Password" hint="At least 8 characters, including a letter and a number.">
        <Input name="password" type="password" required autoComplete="new-password" placeholder="••••••••" />
      </Field>
      <SubmitButton className="w-full">Create account</SubmitButton>
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        By creating an account you agree to the{" "}
        <Link href="/terms" className="underline">terms of service</Link> and{" "}
        <Link href="/privacy" className="underline">privacy policy</Link>.
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(forgotPasswordAction, null);
  return (
    <form action={action} className="space-y-4" data-reveal>
      {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
      {state?.ok ? (
        <Banner tone="success">
          If an account exists for that email, a reset link is on its way. It expires in one hour.
          {state.devLink ? (
            <span className="mt-2 block break-all">
              Email delivery is not configured in this environment. Use this link:{" "}
              <a className="underline" href={state.devLink}>{state.devLink}</a>
            </span>
          ) : null}
        </Banner>
      ) : null}
      <Field label="Email">
        <Input name="email" type="email" required autoComplete="email" placeholder="you@business.com" />
      </Field>
      <SubmitButton className="w-full">Send reset link</SubmitButton>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPasswordAction, null);
  return (
    <form action={action} className="space-y-4" data-reveal>
      {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
      <input type="hidden" name="token" value={token} />
      <Field label="New password" hint="At least 8 characters with a letter and a number.">
        <Input name="password" type="password" required autoComplete="new-password" />
      </Field>
      <Field label="Confirm new password">
        <Input name="confirm" type="password" required autoComplete="new-password" />
      </Field>
      <SubmitButton className="w-full">Update password</SubmitButton>
    </form>
  );
}
