"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { MemberFormState } from "@/app/(app)/members/actions";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { PLANS, computeExpiry, formatDate, isIsoDate, planMonths } from "@/lib/membership";

export type MemberFormDefaults = {
  name: string;
  phone: string;
  address: string;
  emergencyName: string;
  emergencyPhone: string;
  joiningDate: string;
  plan: string;
  startDate: string;
  expiryDate: string;
  manualStatus: string;
  notes: string;
};

type Action = (state: MemberFormState, formData: FormData) => Promise<MemberFormState>;

export function MemberForm({
  action,
  defaults,
  mode,
  cancelHref,
}: {
  action: Action;
  defaults: MemberFormDefaults;
  mode: "create" | "edit";
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = { ...defaults, ...state.values } as MemberFormDefaults;
  const e = state.errors ?? {};

  // Plan + start date drive the expiry date; only "Custom" lets you type it.
  const [plan, setPlan] = useState(v.plan);
  const [startDate, setStartDate] = useState(v.startDate);
  const [customExpiry, setCustomExpiry] = useState(v.plan === "Custom" ? v.expiryDate : "");
  const months = planMonths(plan);
  const expiry = months && isIsoDate(startDate) ? computeExpiry(startDate, months) : customExpiry;

  const err = (name: keyof MemberFormDefaults) =>
    e[name] ? { "aria-invalid": true, "aria-describedby": `${name}-error` } : {};

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.error && <Alert tone="danger" title="Couldn't save">{state.error}</Alert>}
      {Object.keys(e).length > 0 && (
        <Alert tone="danger">Please fix the highlighted fields below.</Alert>
      )}
      {state.duplicateOf && (
        <Alert tone="warning" title="This phone number is already used">
          It belongs to {state.duplicateOf}. If that&apos;s expected (for example, family members sharing a phone),
          save again to confirm.
          <input type="hidden" name="confirmDuplicate" value="yes" />
        </Alert>
      )}

      <Card>
        <CardHeader title="Personal details" />
        <div className="grid gap-5 p-5 sm:grid-cols-2">
          <Field label="Full name" htmlFor="name" error={e.name}>
            <Input id="name" name="name" defaultValue={v.name} autoComplete="off" maxLength={80} required {...err("name")} />
          </Field>
          <Field label="Mobile number" htmlFor="phone" error={e.phone} hint="10-digit Indian mobile number">
            <Input
              id="phone"
              name="phone"
              type="tel"
              inputMode="tel"
              defaultValue={v.phone}
              placeholder="98765 43210"
              maxLength={16}
              required
              {...err("phone")}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Address" htmlFor="address" error={e.address} optional>
              <Textarea id="address" name="address" defaultValue={v.address} rows={2} maxLength={250} {...err("address")} />
            </Field>
          </div>
          <Field label="Emergency contact name" htmlFor="emergencyName" error={e.emergencyName} optional>
            <Input id="emergencyName" name="emergencyName" defaultValue={v.emergencyName} maxLength={80} {...err("emergencyName")} />
          </Field>
          <Field label="Emergency contact phone" htmlFor="emergencyPhone" error={e.emergencyPhone} optional>
            <Input
              id="emergencyPhone"
              name="emergencyPhone"
              type="tel"
              inputMode="tel"
              defaultValue={v.emergencyPhone}
              maxLength={16}
              {...err("emergencyPhone")}
            />
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader title="Membership" description="The expiry date is calculated from the plan and start date." />
        <div className="grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Joining date" htmlFor="joiningDate" error={e.joiningDate}>
            <Input id="joiningDate" name="joiningDate" type="date" defaultValue={v.joiningDate} required {...err("joiningDate")} />
          </Field>
          <Field label="Plan" htmlFor="plan" error={e.plan}>
            <Select id="plan" name="plan" value={plan} onChange={(ev) => setPlan(ev.target.value)} {...err("plan")}>
              {PLANS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.value}
                  {p.months ? ` (${p.months} month${p.months > 1 ? "s" : ""})` : ""}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Start date" htmlFor="startDate" error={e.startDate}>
            <Input
              id="startDate"
              name="startDate"
              type="date"
              value={startDate}
              onChange={(ev) => setStartDate(ev.target.value)}
              required
              {...err("startDate")}
            />
          </Field>
          <Field
            label="Expiry date"
            htmlFor="expiryDate"
            error={e.expiryDate}
            hint={months ? (expiry ? `Valid until ${formatDate(expiry)}` : "Pick a start date") : "Set the last valid day"}
          >
            <Input
              id="expiryDate"
              name="expiryDate"
              type="date"
              value={expiry}
              readOnly={Boolean(months)}
              onChange={(ev) => setCustomExpiry(ev.target.value)}
              {...err("expiryDate")}
            />
          </Field>
          {mode === "edit" && (
            <Field label="Member status" htmlFor="manualStatus" hint="Inactive members are kept but hidden from active counts.">
              <Select id="manualStatus" name="manualStatus" defaultValue={v.manualStatus}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </Field>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader title="Notes" />
        <div className="p-5">
          <Field label="Notes" htmlFor="notes" error={e.notes} optional hint="Health conditions, goals or anything the staff should know.">
            <Textarea id="notes" name="notes" defaultValue={v.notes} rows={3} maxLength={500} {...err("notes")} />
          </Field>
        </div>
      </Card>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Link href={cancelHref} className={buttonClasses("secondary", "lg")}>
          Cancel
        </Link>
        <Button type="submit" size="lg" loading={pending}>
          {pending ? "Saving…" : state.duplicateOf ? "Save anyway" : mode === "create" ? "Add member" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
