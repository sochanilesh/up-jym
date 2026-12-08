"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { PaymentFormState } from "@/app/(app)/fees/actions";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardFooter, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { FeeStatusBadge } from "@/components/fees/fee-badges";
import { MemberAvatar } from "@/components/members/member-avatar";
import { FormSummary } from "@/components/ui/form-summary";
import { PAYMENT_METHODS, feeStatus, formatInr, parseAmount } from "@/lib/fees";
import { PLANS, addDays, computeExpiry, formatDate, isIsoDate, planMonths } from "@/lib/membership";

export type PaymentFormMember = {
  id: string;
  name: string;
  plan: string;
  startDate: string;
  expiryDate: string;
  hasPayments: boolean;
  /** Most recent fee per plan, used to prefill the amount. */
  lastFeeByPlan: Record<string, number>;
};

type Action = (state: PaymentFormState, formData: FormData) => Promise<PaymentFormState>;

/**
 * Expired → renew from today. No fee recorded yet → the current period.
 * Otherwise → the day after the current period ends.
 */
function defaultStart(m: PaymentFormMember | undefined, today: string): string {
  if (!m || !isIsoDate(m.expiryDate) || m.expiryDate < today) return today;
  if (!m.hasPayments && isIsoDate(m.startDate)) return m.startDate;
  return addDays(m.expiryDate, 1);
}

const defaultPlan = (m: PaymentFormMember | undefined) => (m && m.plan ? m.plan : "Monthly");
const defaultFee = (m: PaymentFormMember | undefined, plan: string) =>
  m?.lastFeeByPlan[plan] ? String(m.lastFeeByPlan[plan]) : "";

export function PaymentForm({
  action,
  members,
  initialMemberId,
  today,
  cancelHref,
}: {
  action: Action;
  members: PaymentFormMember[];
  initialMemberId: string;
  today: string;
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const sv = state.values ?? {};
  const e = state.errors ?? {};

  const initial = members.find((m) => m.id === (sv.memberId ?? initialMemberId));
  const [memberId, setMemberId] = useState(initial?.id ?? "");
  const member = members.find((m) => m.id === memberId);

  const [plan, setPlan] = useState(sv.plan ?? defaultPlan(initial));
  const [periodStart, setPeriodStart] = useState(sv.periodStart ?? defaultStart(initial, today));
  const [customEnd, setCustomEnd] = useState(sv.periodEnd ?? "");
  const [amountDue, setAmountDue] = useState(sv.amountDue ?? defaultFee(initial, plan));
  // "Amount received" follows the fee until the user changes it.
  const [paidOverride, setPaidOverride] = useState<string | null>(sv.amountPaid ?? null);
  const amountPaid = paidOverride ?? amountDue;
  const [balanceDueBy, setBalanceDueBy] = useState(sv.balanceDueBy ?? "");

  const months = planMonths(plan);
  const periodEnd = months && isIsoDate(periodStart) ? computeExpiry(periodStart, months) : customEnd;

  const due = parseAmount(amountDue);
  const paid = amountPaid === "" ? 0 : parseAmount(amountPaid);
  const balance = due !== null && paid !== null ? due - paid : null;
  const hasBalance = balance !== null && balance > 0;
  const fallbackBalanceDate = isIsoDate(periodStart) && periodStart > today ? periodStart : today;

  function chooseMember(id: string) {
    const m = members.find((x) => x.id === id);
    const p = defaultPlan(m);
    setMemberId(id);
    setPlan(p);
    setPeriodStart(defaultStart(m, today));
    setCustomEnd("");
    setAmountDue(defaultFee(m, p));
    setPaidOverride(null);
  }

  function choosePlan(p: string) {
    setPlan(p);
    const fee = defaultFee(member, p);
    if (fee) setAmountDue(fee);
  }

  const err = (name: string) =>
    (e as Record<string, string | undefined>)[name] ? { "aria-invalid": true } : {};

  let renewalNote: string | null = null;
  if (member && isIsoDate(periodEnd)) {
    renewalNote =
      !isIsoDate(member.expiryDate) || periodEnd > member.expiryDate
        ? `Saving moves ${member.name}'s membership to ${plan}, valid until ${formatDate(periodEnd)}.`
        : `Membership dates stay as they are (valid until ${formatDate(member.expiryDate)}).`;
  }

  return (
    <form action={formAction} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start" noValidate>
      <div className="min-w-0 space-y-6">
        {state.error && <Alert tone="danger" title="Couldn't save">{state.error}</Alert>}
        {Object.keys(e).length > 0 && <Alert tone="danger">Please fix the highlighted fields below.</Alert>}

        <Card>
          <CardHeader title="Member & period" icon="members" tone="info" description="The period end is calculated from the plan and start date." />
          <div className="grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2 lg:col-span-3">
              <Field label="Member" htmlFor="memberId" error={e.memberId}>
                <Select id="memberId" name="memberId" value={memberId} onChange={(ev) => chooseMember(ev.target.value)} {...err("memberId")}>
                  <option value="" disabled>
                    Choose a member…
                  </option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} · {m.id}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Plan" htmlFor="plan" error={e.plan}>
              <Select id="plan" name="plan" value={plan} onChange={(ev) => choosePlan(ev.target.value)} {...err("plan")}>
                {PLANS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.value}
                    {p.months ? ` (${p.months} month${p.months > 1 ? "s" : ""})` : ""}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Period start" htmlFor="periodStart" error={e.periodStart}>
              <Input
                id="periodStart"
                name="periodStart"
                type="date"
                value={periodStart}
                onChange={(ev) => setPeriodStart(ev.target.value)}
                {...err("periodStart")}
              />
            </Field>
            <Field
              label="Period end"
              htmlFor="periodEnd"
              error={e.periodEnd}
              hint={months ? (periodEnd ? `Valid until ${formatDate(periodEnd)}` : "Pick a start date") : "Set the last valid day"}
            >
              <Input
                id="periodEnd"
                name="periodEnd"
                type="date"
                value={periodEnd}
                readOnly={Boolean(months)}
                onChange={(ev) => setCustomEnd(ev.target.value)}
                {...err("periodEnd")}
              />
            </Field>
          </div>
          {renewalNote && (
            <CardFooter>
              <Icon name="info" className="h-4 w-4 shrink-0 text-info" />
              {renewalNote}
            </CardFooter>
          )}
        </Card>

        <Card>
          <CardHeader title="Payment" icon="fees" tone="primary" description="Enter 0 received to record the fee as pending." />
          <div className="grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Fee (₹)" htmlFor="amountDue" error={e.amountDue}>
              <Input
                id="amountDue"
                name="amountDue"
                inputMode="numeric"
                value={amountDue}
                onChange={(ev) => setAmountDue(ev.target.value)}
                placeholder="1500"
                maxLength={9}
                {...err("amountDue")}
              />
            </Field>
            <Field
              label="Amount received (₹)"
              htmlFor="amountPaid"
              error={e.amountPaid}
              hint={hasBalance ? `${formatInr(balance!)} left to pay` : balance === 0 ? "Paid in full" : undefined}
            >
              <Input
                id="amountPaid"
                name="amountPaid"
                inputMode="numeric"
                value={amountPaid}
                onChange={(ev) => setPaidOverride(ev.target.value)}
                maxLength={9}
                {...err("amountPaid")}
              />
            </Field>
            {paid !== 0 && (
              <>
                <Field label="Payment date" htmlFor="paymentDate" error={e.paymentDate}>
                  <Input
                    id="paymentDate"
                    name="paymentDate"
                    type="date"
                    defaultValue={sv.paymentDate ?? today}
                    max={today}
                    {...err("paymentDate")}
                  />
                </Field>
                <Field label="Method" htmlFor="method" error={e.method}>
                  <Select id="method" name="method" defaultValue={sv.method ?? "Cash"} {...err("method")}>
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </Select>
                </Field>
              </>
            )}
            {hasBalance && (
              <Field
                label="Balance due by"
                htmlFor="balanceDueBy"
                error={e.balanceDueBy}
                hint="Shows in fee reminders from this date."
              >
                <Input
                  id="balanceDueBy"
                  name="balanceDueBy"
                  type="date"
                  value={balanceDueBy || fallbackBalanceDate}
                  onChange={(ev) => setBalanceDueBy(ev.target.value)}
                  {...err("balanceDueBy")}
                />
              </Field>
            )}
            <div className="sm:col-span-2 lg:col-span-3">
              <Field label="Notes" htmlFor="notes" error={e.notes} optional hint="Receipt number, discount, etc.">
                <Textarea id="notes" name="notes" defaultValue={sv.notes ?? ""} rows={2} maxLength={300} {...err("notes")} />
              </Field>
            </div>
          </div>
        </Card>

      </div>

      <FormSummary
        title="Payment summary"
        heading={
          <div className="flex items-center gap-3">
            <MemberAvatar id={member?.id ?? "none"} name={member?.name ?? "?"} photoUrl={null} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-semibold text-text">{member?.name ?? "Choose a member"}</p>
              <p className="tabular truncate text-xs text-subtle">{member ? `${member.id} · ${plan}` : plan}</p>
            </div>
          </div>
        }
        rows={[
          [
            "Period",
            isIsoDate(periodStart) && isIsoDate(periodEnd) ? `${formatDate(periodStart)} – ${formatDate(periodEnd)}` : "—",
          ],
          ["Fee", due !== null ? formatInr(due) : "—"],
          ["Received", paid !== null ? formatInr(paid) : "—"],
          [
            "Balance",
            balance !== null ? (
              <span className={balance > 0 ? "text-warning" : "text-success"}>{formatInr(Math.max(0, balance))}</span>
            ) : (
              "—"
            ),
          ],
          ["Status", due !== null && paid !== null ? <FeeStatusBadge status={feeStatus(due, paid)} /> : "—"],
        ]}
        note={renewalNote ?? "A payment ID is created automatically when you save."}
        footer={
          <>
            <Button type="submit" size="lg" loading={pending} className="w-full">
              {pending ? "Saving…" : "Save payment"}
            </Button>
            <Link href={cancelHref} className={buttonClasses("secondary", "lg", "w-full")}>
              Cancel
            </Link>
          </>
        }
      />
    </form>
  );
}
