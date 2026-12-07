import "server-only";
import { listUpcoming, type UpcomingItem } from "@/lib/upcoming";
import { listSubscriptionsWithFees } from "@/server/repo/subscriptions";

/** US-4: renewals due within `days` of `now`. The caller supplies `now` (never the real clock here). */
export async function getUpcoming(input: { days: number; now: Date }): Promise<UpcomingItem[]> {
  const subscriptions = await listSubscriptionsWithFees();
  return listUpcoming(subscriptions, input);
}
