"use client";

import { useMemo, useState } from "react";
import { useActionState } from "react";
import { CheckCircle2 } from "lucide-react";
import { requestCustomPlanAction } from "@/app/actions/quotes";
import { CUSTOM_FEATURES, TERMS, buildQuote, clampInt } from "@/lib/quote";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Banner, SubmitButton } from "@/components/ui/feedback";

const PRODUCT_PRESETS = [500, 1000, 5000, 20000];

function money(value: number) {
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function PlanBuilder() {
  const [products, setProducts] = useState(1000);
  const [seats, setSeats] = useState(2);
  const [months, setMonths] = useState(12);
  const [features, setFeatures] = useState<string[]>(["ai", "automations"]);
  const [state, action] = useActionState(requestCustomPlanAction, null);

  const quote = useMemo(() => buildQuote({ products, seats, months, features }), [products, seats, months, features]);

  function toggleFeature(id: string) {
    setFeatures((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
      <form action={action} className="card-surface space-y-4 p-5">
        <input type="hidden" name="products" value={quote.products} />
        <input type="hidden" name="seats" value={quote.seats} />
        <input type="hidden" name="months" value={quote.months} />
        <input type="hidden" name="features" value={quote.features.join(",")} />

        <div>
          <p className="text-sm font-semibold">1. How many products do you track?</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">500 products and 2 staff seats are included in the base price.</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {PRODUCT_PRESETS.map((preset) => (
              <Button
                key={preset}
                type="button"
                size="sm"
                variant={products === preset ? "default" : "outline"}
                onClick={() => setProducts(preset)}
              >
                {preset.toLocaleString()}
              </Button>
            ))}
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <Field label="Exact product count">
              <Input
                type="number"
                min={100}
                max={200000}
                step={100}
                value={products}
                onChange={(event) => setProducts(clampInt(Number(event.target.value), 100, 200000, 500))}
              />
            </Field>
            <Field label="Staff seats">
              <Input
                type="number"
                min={1}
                max={200}
                value={seats}
                onChange={(event) => setSeats(clampInt(Number(event.target.value), 1, 200, 2))}
              />
            </Field>
          </div>
        </div>

        <div>
          <p className="text-sm font-semibold">2. How long do you need it?</p>
          <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {TERMS.map((term) => (
              <Button
                key={term.months}
                type="button"
                size="sm"
                variant={months === term.months ? "default" : "outline"}
                onClick={() => setMonths(term.months)}
              >
                {term.label}
                {term.discount > 0 ? <span className="ml-1 opacity-80">-{Math.round(term.discount * 100)}%</span> : null}
              </Button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-sm font-semibold">3. Which features do you need?</p>
          <div className="mt-2 space-y-1.5">
            {CUSTOM_FEATURES.map((feature) => (
              <label
                key={feature.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-border px-2.5 py-1.5 text-sm"
              >
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-input accent-[var(--primary)]"
                    checked={features.includes(feature.id)}
                    onChange={() => toggleFeature(feature.id)}
                  />
                  <span>
                    {feature.label}
                    <span className="block text-[10px] text-muted-foreground">{feature.hint}</span>
                  </span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">+{money(feature.price)}/mo</span>
              </label>
            ))}
          </div>
        </div>

        <div className="border-t border-border pt-3">
          <p className="text-sm font-semibold">4. Where do we send the confirmation?</p>
          {state?.error ? <Banner tone="danger" className="mt-2">{state.error}</Banner> : null}
          {state?.ok ? (
            <Banner tone="success" className="mt-2">
              Quote sent. We estimated {money(state.monthly ?? 0)} per month, {money(state.total ?? 0)} for{" "}
              {state.months ?? 0} month(s). A person confirms it before any charge. Check your inbox for our reply.
            </Banner>
          ) : null}
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <Field label="Your name">
              <Input name="name" required placeholder="Aisha Rahman" />
            </Field>
            <Field label="Work email">
              <Input name="email" type="email" required placeholder="you@business.com" />
            </Field>
          </div>
          <div className="mt-2">
            <Field label="Business name" hint="Optional">
              <Input name="business" placeholder="Fresh Mart LLC" />
            </Field>
          </div>
          <div className="mt-2">
            <Field label="Anything else?" hint="Optional: branches, migration date, current system">
              <Textarea name="message" rows={2} maxLength={1000} placeholder="We have 3 branches and want to start in January." />
            </Field>
          </div>
          <SubmitButton className="mt-3 w-full">Send custom plan request</SubmitButton>
          <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
            This is an estimate, not a payment. No card is taken here. We reply with a written offer and you accept it
            before anything is charged.
          </p>
        </div>
      </form>

      <div className="card-surface p-5">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Your estimate</p>
        <p className="mt-2 text-3xl font-semibold tracking-tight">
          {money(quote.perMonth)}
          <span className="text-sm font-normal text-muted-foreground">/month</span>
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {quote.months > 1 ? (
            <>
              Billed once: {money(quote.total)} for {quote.months} months
              {quote.discountPercent > 0 ? ` (${quote.discountPercent}% term discount, saved ${money(quote.discountAmount)})` : ""}
            </>
          ) : (
            <>{money(quote.total)} per month, no term discount</>
          )}
        </p>

        <ul className="mt-4 space-y-2 border-t border-border pt-3 text-sm">
          {quote.lines.map((line) => (
            <li key={line.label} className="flex items-start justify-between gap-3">
              <span>
                <span className="block font-medium">{line.label}</span>
                <span className="block text-[11px] text-muted-foreground">{line.detail}</span>
              </span>
              <span className="shrink-0 tabular-nums">{money(line.amount)}</span>
            </li>
          ))}
        </ul>

        <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-sm">
          <span className="text-muted-foreground">Monthly price</span>
          <span className="font-medium tabular-nums">{money(quote.monthly)}</span>
        </div>
        {quote.discountPercent > 0 ? (
          <div className="mt-1 flex items-center justify-between text-sm text-success">
            <span>Term discount ({quote.discountPercent}%)</span>
            <span className="tabular-nums">-{money(quote.discountAmount)}</span>
          </div>
        ) : null}
        <div className="mt-1 flex items-center justify-between border-t border-border pt-2 text-sm font-semibold">
          <span>Total for {quote.months} month(s)</span>
          <span className="tabular-nums">{money(quote.total)}</span>
        </div>

        <ul className="mt-4 space-y-1 text-[11px] text-muted-foreground">
          <li className="flex gap-1.5"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-primary" /> 14-day trial before you pay anything.</li>
          <li className="flex gap-1.5"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-primary" /> Prices in USD, VAT excluded.</li>
          <li className="flex gap-1.5"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-primary" /> More than 200,000 products or 200 seats? Ask us — we price it by hand.</li>
        </ul>
      </div>
    </div>
  );
}
