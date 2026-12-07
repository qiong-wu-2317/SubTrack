import "server-only";
import { canTransition, effectiveStatus } from "@/lib/status";
import type { SubscriptionDetail, SubscriptionRecord } from "@/lib/types";
import { failure, type Result } from "@/server/errors";
import {
  deleteSubscriptionById,
  findSubscriptionById,
  listSubscriptionsWithFees,
  updateSubscriptionById,
} from "@/server/repo/subscriptions";
import type { SubscriptionUpdate } from "@/server/schemas";

/** US-2: every subscription, by name, in any status. */
export async function listSubscriptions(): Promise<SubscriptionRecord[]> {
  return listSubscriptionsWithFees();
}

/** US-2: one subscription for the edit page, or null. */
export async function getSubscription(id: string): Promise<SubscriptionDetail | null> {
  return findSubscriptionById(id);
}

function notFound(id: string) {
  return failure("NOT_FOUND", `Subscription ${id} not found`);
}

/** US-2: apply a partial update, enforcing BR-4 against the status as of `now` (BR-5). */
export async function updateSubscription(
  id: string,
  changes: SubscriptionUpdate,
  now: Date,
): Promise<Result<SubscriptionDetail>> {
  const current = await findSubscriptionById(id);
  if (current === null) return notFound(id);

  const from = effectiveStatus(current, now);
  // BR-4: expired is terminal, so nothing about it may change.
  if (from === "expired") {
    return failure("INVALID_TRANSITION", "Expired subscriptions cannot be changed");
  }
  const to = changes.status;
  if (to !== undefined && to !== from && !canTransition(from, to)) {
    return failure("INVALID_TRANSITION", `Cannot change status from ${from} to ${to}`);
  }
  return { data: await updateSubscriptionById(id, changes) };
}

/** US-2: hard delete; fees go with it (and payments, once US-6 adds them). */
export async function deleteSubscription(id: string): Promise<Result<{ id: string }>> {
  const deleted = await deleteSubscriptionById(id);
  return deleted ? { data: { id } } : notFound(id);
}
