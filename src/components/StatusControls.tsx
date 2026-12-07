"use client";

import { useActionState } from "react";
import { changeStatusForm, type SubscriptionFormState } from "@/app/subscriptions/actions";
import { canTransition } from "@/lib/status";
import { SUBSCRIPTION_STATUSES, type SubscriptionStatus } from "@/lib/types";

const INITIAL: SubscriptionFormState = { status: "idle" };

function label(from: SubscriptionStatus, to: SubscriptionStatus): string {
  if (to === "active") return from === "paused" ? "Resume" : "Activate";
  if (to === "paused") return "Pause";
  if (to === "cancelled") return "Cancel";
  return "Mark expired";
}

/** US-2: one button per status BR-4 allows from `status` (already evaluated for BR-5). */
export function StatusControls({ id, status }: { id: string; status: SubscriptionStatus }) {
  const [state, formAction, pending] = useActionState(changeStatusForm.bind(null, id), INITIAL);
  const targets = SUBSCRIPTION_STATUSES.filter((to) => canTransition(status, to));

  if (targets.length === 0) {
    return <p className="text-sm text-neutral-500">Expired subscriptions can&apos;t be changed.</p>;
  }

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      {targets.map((to) => (
        <button
          key={to}
          type="submit"
          name="status"
          value={to}
          disabled={pending}
          className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm disabled:opacity-50 dark:border-neutral-700"
        >
          {label(status, to)}
        </button>
      ))}
      {state.status === "error" ? (
        <p role="alert" className="text-sm text-red-600">
          {state.error.message}
        </p>
      ) : null}
    </form>
  );
}
