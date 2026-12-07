"use server";

import { revalidatePath } from "next/cache";
import type { SubscriptionDetail } from "@/lib/types";
import { internalFailure, validationFailure, type Result } from "@/server/errors";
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
