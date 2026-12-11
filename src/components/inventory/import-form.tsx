"use client";

import { useActionState } from "react";
import { importProductsAction } from "@/app/actions/inventory";
import { Field, Select, Textarea } from "@/components/ui/field";
import { Banner, SubmitButton } from "@/components/ui/feedback";

export function ImportForm() {
  const [state, action] = useActionState(importProductsAction, null);
  return (
    <form action={action} className="form-scroll space-y-4">
      {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
      {state?.ok && state.message ? <Banner tone="success">{state.message}</Banner> : null}

      <Field label="CSV file" hint="Max 2 MB per import. UTF-8 encoded CSV.">
        <input
          type="file"
          name="file"
          accept=".csv,text/csv"
          className="block w-full rounded-lg border border-input bg-card p-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:text-primary-foreground"
        />
      </Field>

      <Field label="…or paste CSV content">
        <Textarea name="csv" rows={6} placeholder={"name,sku,category,unit,purchase_price,selling_price,quantity,min_stock,expiry_date\nMilk 1L,MILK-1L,Dairy,carton,6.5,9.5,48,24,2026-12-05"} />
      </Field>

      <Field label="When the SKU exists">
        <Select name="mode" defaultValue="merge">
          <option value="merge">Update product details and add the quantity (recommended)</option>
          <option value="stock_only">Add the quantity only, leave details unchanged</option>
        </Select>
      </Field>

      <SubmitButton>Start import</SubmitButton>
      <p className="text-[11px] text-muted-foreground">
        Imported quantities create audited “received” transactions with reference IMPORT, so nothing changes silently.
      </p>
    </form>
  );
}
