"use client";

import { useActionState } from "react";
import { createCategoryAction, createSupplierAction } from "@/app/actions/inventory";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { Banner, SubmitButton } from "@/components/ui/feedback";

export function AddCategoryForm() {
  const [state, action] = useActionState(createCategoryAction, null);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Add category</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
        {state?.ok ? <Banner tone="success">{state.message}</Banner> : null}
        <form action={action} className="flex gap-2">
          <Input name="name" placeholder="e.g. Frozen" required />
          <SubmitButton variant="outline">Add</SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}

export function AddSupplierForm() {
  const [state, action] = useActionState(createSupplierAction, null);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Add supplier</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {state?.error ? <Banner tone="danger">{state.error}</Banner> : null}
        {state?.ok ? <Banner tone="success">{state.message}</Banner> : null}
        <form action={action} className="grid gap-2 sm:grid-cols-2">
          <Field label="Name"><Input name="name" required placeholder="Gulf Fresh" /></Field>
          <Field label="Lead time (days)"><Input name="leadTimeDays" type="number" min="0" defaultValue={3} /></Field>
          <Field label="Email"><Input name="email" type="email" placeholder="orders@supplier.com" /></Field>
          <Field label="Phone"><Input name="phone" placeholder="+1 555 000 0000" /></Field>
          <div className="sm:col-span-2"><SubmitButton variant="outline">Add supplier</SubmitButton></div>
        </form>
      </CardContent>
    </Card>
  );
}
