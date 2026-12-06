"use client";

import { useActionState } from "react";
import type { CollectFormState } from "@/app/(app)/fees/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { PAYMENT_METHODS } from "@/lib/fees";

type Action = (state: CollectFormState, formData: FormData) => Promise<CollectFormState>;

export function CollectForm({ action, balance, today }: { action: Action; balance: number; today: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = state.values ?? {};
  const e = state.errors ?? {};

  return (
    <form action={formAction} className="space-y-4 p-5" noValidate>
      {state.error && <Alert tone="danger" title="Couldn't save">{state.error}</Alert>}
      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="Amount received (₹)" htmlFor="amount" error={e.amount}>
          <Input
            id="amount"
            name="amount"
            inputMode="numeric"
            defaultValue={v.amount ?? String(balance)}
            maxLength={9}
            aria-invalid={e.amount ? true : undefined}
          />
        </Field>
        <Field label="Payment date" htmlFor="paymentDate" error={e.paymentDate}>
          <Input
            id="paymentDate"
            name="paymentDate"
            type="date"
            defaultValue={v.paymentDate ?? today}
            max={today}
            aria-invalid={e.paymentDate ? true : undefined}
          />
        </Field>
        <Field label="Method" htmlFor="method" error={e.method}>
          <Select id="method" name="method" defaultValue={v.method ?? "Cash"} aria-invalid={e.method ? true : undefined}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="flex justify-end">
        <Button type="submit" loading={pending}>
          {pending ? "Saving…" : "Save payment"}
        </Button>
      </div>
    </form>
  );
}
