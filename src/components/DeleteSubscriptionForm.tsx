"use client";

import { useActionState } from "react";
import { deleteSubscriptionForm, type SubscriptionFormState } from "@/app/subscriptions/actions";

const INITIAL: SubscriptionFormState = { status: "idle" };

/** US-2: hard delete behind an explicit confirmation (fees cascade; API.md). */
export function DeleteSubscriptionForm({ id, name }: { id: string; name: string }) {
  const [state, formAction, pending] = useActionState(deleteSubscriptionForm.bind(null, id), INITIAL);

  return (
    <form action={formAction} className="space-y-3">
      <h2 className="text-lg font-semibold text-red-700 dark:text-red-400">Delete</h2>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="confirm" required className="mt-1" />
        <span>
          I understand this permanently deletes {name} and all of its fees. This cannot be undone.
        </span>
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-red-700 px-3 py-1.5 text-sm text-white disabled:opacity-50"
      >
        Delete subscription
      </button>
      {state.status === "error" ? (
        <p role="alert" className="text-sm text-red-600">
          {state.error.message}
        </p>
      ) : null}
    </form>
  );
}
