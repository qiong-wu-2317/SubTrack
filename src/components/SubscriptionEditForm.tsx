"use client";

import { useActionState } from "react";
import { saveSubscriptionForm, type SubscriptionFormState } from "@/app/subscriptions/actions";
import { BILLING_CYCLES, type SubscriptionDetail } from "@/lib/types";

const INITIAL: SubscriptionFormState = { status: "idle" };

/** BR-7: calendar days are stored as UTC midnight, so show the UTC day. */
function calendarDay(date: Date | null): string {
  return date === null ? "" : date.toISOString().slice(0, 10);
}

const inputClass =
  "mt-1 w-full rounded-md border border-neutral-300 bg-transparent px-2 py-1 dark:border-neutral-700";

function Field(props: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="text-neutral-600 dark:text-neutral-400">{props.label}</span>
      {props.children}
      {props.error ? <span className="mt-1 block text-xs text-red-600">{props.error}</span> : null}
    </label>
  );
}

/** US-2: edit every field except status (BR-4 status changes have their own controls). */
export function SubscriptionEditForm({ subscription: sub }: { subscription: SubscriptionDetail }) {
  const [state, formAction, pending] = useActionState(
    saveSubscriptionForm.bind(null, sub.id),
    INITIAL,
  );
  const fields = state.status === "error" ? (state.error.fields ?? {}) : {};

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2">
      <Field label="Name" error={fields.name}>
        <input name="name" defaultValue={sub.name} required className={inputClass} />
      </Field>
      <Field label="Vendor" error={fields.vendor}>
        <input name="vendor" defaultValue={sub.vendor ?? ""} className={inputClass} />
      </Field>
      <Field label="Category" error={fields.category}>
        <input name="category" defaultValue={sub.category} className={inputClass} />
      </Field>
      <Field label="Amount per cycle (cents)" error={fields.amountCents}>
        <input
          name="amountCents"
          defaultValue={String(sub.amountCents)}
          inputMode="numeric"
          required
          className={inputClass}
        />
      </Field>
      <Field label="Currency" error={fields.currency}>
        <input name="currency" defaultValue={sub.currency} required className={inputClass} />
      </Field>
      <Field label="Billing cycle" error={fields.billingCycle}>
        <select name="billingCycle" defaultValue={sub.billingCycle} className={inputClass}>
          {BILLING_CYCLES.map((cycle) => (
            <option key={cycle} value={cycle}>
              {cycle}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Interval days (custom cycle)" error={fields.intervalDays}>
        <input
          name="intervalDays"
          defaultValue={sub.intervalDays === null ? "" : String(sub.intervalDays)}
          inputMode="numeric"
          className={inputClass}
        />
      </Field>
      <Field label="Start date" error={fields.startDate}>
        <input type="date" name="startDate" defaultValue={calendarDay(sub.startDate)} className={inputClass} />
      </Field>
      <Field label="Next renewal" error={fields.nextRenewalDate}>
        <input
          type="date"
          name="nextRenewalDate"
          defaultValue={calendarDay(sub.nextRenewalDate)}
          className={inputClass}
        />
      </Field>
      <Field label="End date (expiration)" error={fields.endDate}>
        <input type="date" name="endDate" defaultValue={calendarDay(sub.endDate)} className={inputClass} />
      </Field>
      <Field label="Trial ends" error={fields.trialEndDate}>
        <input
          type="date"
          name="trialEndDate"
          defaultValue={calendarDay(sub.trialEndDate)}
          className={inputClass}
        />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="autoRenew" defaultChecked={sub.autoRenew} />
        Renews automatically
      </label>

      <div className="flex items-center gap-3 sm:col-span-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-neutral-900 px-3 py-1.5 text-sm text-white disabled:opacity-50 dark:bg-white dark:text-neutral-900"
        >
          Save changes
        </button>
        <p role="status" className="text-sm">
          {state.status === "saved" ? "Saved." : null}
          {state.status === "error" ? <span className="text-red-600">{state.error.message}</span> : null}
        </p>
      </div>
    </form>
  );
}
