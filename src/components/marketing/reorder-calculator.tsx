"use client";

import { useMemo, useState } from "react";
import { Calculator } from "lucide-react";

type Sliders = { daily: number; lead: number; safety: number };

function Field({
  name,
  label,
  hint,
  value,
  min,
  max,
  suffix,
  onChange,
}: {
  name: string;
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  suffix: string;
  onChange: (value: number) => void;
}) {
  const id = `reorder-${name}`;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <span className="text-sm font-semibold text-primary">
          {value} {suffix}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="range mt-2"
        aria-describedby={`${id}-hint`}
      />
      <p id={`${id}-hint`} className="text-[11px] text-muted-foreground">
        {hint}
      </p>
    </div>
  );
}

/**
 * A small working example of the reorder maths the app runs per product:
 * reorder point = daily sales × (delivery days + safety days).
 * It shows the numbers change as the visitor moves the sliders, so the value is
 * visible before anyone signs up.
 */
export function ReorderCalculator() {
  const [values, setValues] = useState<Sliders>({ daily: 12, lead: 3, safety: 2 });

  const { point, cover, days } = useMemo(() => {
    const cover = values.daily * 14;
    const point = Math.ceil(values.daily * (values.lead + values.safety));
    const days = values.daily > 0 ? Math.ceil(cover / values.daily) : 0;
    return { point, cover, days };
  }, [values]);

  function set(key: keyof Sliders) {
    return (value: number) => setValues((current) => ({ ...current, [key]: value }));
  }

  return (
    <div className="card-surface overflow-hidden">
      <div className="grid gap-0 md:grid-cols-[1.05fr_1fr]">
        <div className="space-y-5 p-6 md:p-7">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-primary">
              <Calculator className="h-4 w-4" />
            </span>
            <p className="text-sm font-semibold">Try the reorder maths</p>
          </div>
          <Field
            name="daily"
            label="Sales per day"
            hint="How many units leave the shelf on a normal day."
            value={values.daily}
            min={1}
            max={200}
            suffix="units"
            onChange={set("daily")}
          />
          <Field
            name="lead"
            label="Days until a delivery arrives"
            hint="From the moment you order to the moment it is on the shelf."
            value={values.lead}
            min={1}
            max={30}
            suffix="days"
            onChange={set("lead")}
          />
          <Field
            name="safety"
            label="Extra days of cover"
            hint="A buffer for a busy weekend or a late supplier."
            value={values.safety}
            min={0}
            max={14}
            suffix="days"
            onChange={set("safety")}
          />
        </div>

        <div className="flex flex-col justify-between gap-5 border-t border-border bg-muted/40 p-6 md:border-l md:border-t-0 md:p-7">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Reorder when stock reaches</p>
            <p className="mt-1 text-5xl font-semibold tracking-tight text-primary tabular-nums">{point}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              units. That is {values.lead + values.safety} days of cover, so the next delivery lands before the shelf is empty.
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Suggested order</span>
              <span className="font-semibold text-foreground">
                {cover} units · {days} days
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-border">
              <div
                className="bar-animate h-full rounded-full bg-primary transition-[width] duration-300 ease-in-out"
                style={{ width: `${Math.min(100, Math.round((point / Math.max(cover, 1)) * 100))}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              The filled part is how much of a two-week order you need before you order again.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
