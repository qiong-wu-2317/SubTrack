"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { SubscriptionDetail } from "@/lib/types";
import {
  type ErrorBody,
  failure,
  internalFailure,
  validationFailure,
  type Result,
} from "@/server/errors";
import { SubscriptionIdSchema, SubscriptionUpdateSchema } from "@/server/schemas";
import * as service from "@/server/services/subscriptions";

// Spend and status shown on these pages depend on the subscription.
function revalidateSubscriptionPages(): void {
  revalidatePath("/");
  revalidatePath("/subscriptions", "layout");
}

/** US-2: partial update; BR-4 is enforced by the service. */
export async function updateSubscription(
  id: unknown,
  input: unknown,
): Promise<Result<SubscriptionDetail>> {
  const parsedId = SubscriptionIdSchema.safeParse(id);
  if (!parsedId.success) return validationFailure(parsedId.error);
  const parsed = SubscriptionUpdateSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);

  try {
    // `now` is taken here at the edge (BR-5).
    const result = await service.updateSubscription(parsedId.data, parsed.data, new Date());
    if ("data" in result) revalidateSubscriptionPages();
    return result;
  } catch (err) {
    return internalFailure(err);
  }
}

/** US-2: hard delete, cascading fees. The UI confirms first. */
export async function deleteSubscription(id: unknown): Promise<Result<{ id: string }>> {
  const parsedId = SubscriptionIdSchema.safeParse(id);
  if (!parsedId.success) return validationFailure(parsedId.error);

  try {
    const result = await service.deleteSubscription(parsedId.data);
    if ("data" in result) revalidateSubscriptionPages();
    return result;
  } catch (err) {
    return internalFailure(err);
  }
}

export type SubscriptionFormState =
  | { status: "idle" }
  | { status: "saved" }
  | { status: "error"; error: ErrorBody["error"] };

function text(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/** Whole numbers become numbers; anything else stays a string so Zod rejects it (BR-1: no parseFloat). */
function wholeNumber(raw: string): number | string {
  return /^\d+$/.test(raw) ? Number(raw) : raw;
}

/** The edit form posts every field; blank optional fields mean "none". */
function formToUpdate(form: FormData): Record<string, unknown> {
  const orNull = (key: string) => text(form, key) || null;
  const intervalDays = text(form, "intervalDays");
  return {
    name: text(form, "name"),
    vendor: orNull("vendor"),
    category: text(form, "category"),
    amountCents: wholeNumber(text(form, "amountCents")),
    currency: text(form, "currency"),
    billingCycle: text(form, "billingCycle"),
    intervalDays: intervalDays === "" ? null : wholeNumber(intervalDays),
    startDate: text(form, "startDate"),
    nextRenewalDate: text(form, "nextRenewalDate"),
    endDate: orNull("endDate"),
    trialEndDate: orNull("trialEndDate"),
    autoRenew: form.has("autoRenew"),
  };
}

/** US-2: `useActionState` adapter for the edit form. */
export async function saveSubscriptionForm(
  id: string,
  _previous: SubscriptionFormState,
  form: FormData,
): Promise<SubscriptionFormState> {
  const result = await updateSubscription(id, formToUpdate(form));
  return "data" in result ? { status: "saved" } : { status: "error", error: result.error };
}

/** US-2: pause, resume, cancel or expire; the submit button carries the new status (BR-4). */
export async function changeStatusForm(
  id: string,
  _previous: SubscriptionFormState,
  form: FormData,
): Promise<SubscriptionFormState> {
  const result = await updateSubscription(id, { status: form.get("status") });
  return "data" in result ? { status: "saved" } : { status: "error", error: result.error };
}

const CONFIRM_MESSAGE = "Tick the box to confirm the deletion";

/** US-2: delete only when the confirmation box was ticked, then go back to the list. */
export async function deleteSubscriptionForm(
  id: string,
  _previous: SubscriptionFormState,
  form: FormData,
): Promise<SubscriptionFormState> {
  // The checkbox is `required` in the UI; check again here so no request skips it.
  if (form.get("confirm") !== "on") {
    const { error } = failure("VALIDATION_ERROR", CONFIRM_MESSAGE, { confirm: CONFIRM_MESSAGE });
    return { status: "error", error };
  }
  const result = await deleteSubscription(id);
  if ("error" in result) return { status: "error", error: result.error };
  // redirect() throws to end the request, so it stays outside any try/catch.
  redirect("/subscriptions");
}
