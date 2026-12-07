import { compareAsc, isAfter, isBefore } from "date-fns";
import { perCycleCostCents } from "@/lib/billing";
import type { Cents } from "@/lib/money";
import { effectiveStatus, utcDayStart } from "@/lib/status";
import type { SubscriptionRecord } from "@/lib/types";

export type UpcomingItem = {
  id: string;
  name: string;
  /** Calendar day at UTC midnight (BR-7). */
  date: Date;
  /** What this renewal charges, in `currency` (BR-6, BR-9). */
  amountCents: Cents;
  currency: string;
};

/** The UTC day `days` calendar days after `day` (BR-7). Date.UTC rolls over months and years. */
function addUtcDays(day: Date, days: number): Date {
  return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate() + days));
}

/**
 * BR-8: only active plans and trials (which convert) bill again; BR-5 decides what has expired.
 * A plan without auto-renew ends instead of renewing, which is a US-5 expiry event.
 */
function willRenew(sub: SubscriptionRecord, now: Date): boolean {
  if (!sub.autoRenew) return false;
  const status = effectiveStatus(sub, now);
  return status === "active" || status === "trial";
}

/** A trial is first charged when it ends (BR-8: trials report their cost after the trial). */
function dueDate(sub: SubscriptionRecord): Date {
  if (sub.status === "trial" && sub.trialEndDate !== null) return sub.trialEndDate;
  return sub.nextRenewalDate;
}

/** US-4: renewals due from today through today + `days`, both ends inclusive, in UTC days. */
export function listUpcoming(
  subs: readonly SubscriptionRecord[],
  input: { now: Date; days: number },
): UpcomingItem[] {
  const first = utcDayStart(input.now);
  const last = addUtcDays(first, input.days);
  const items: UpcomingItem[] = [];
  for (const sub of subs) {
    if (!willRenew(sub, input.now)) continue;
    const date = utcDayStart(dueDate(sub));
    if (isBefore(date, first) || isAfter(date, last)) continue;
    items.push({
      id: sub.id,
      name: sub.name,
      date,
      amountCents: perCycleCostCents(sub),
      currency: sub.currency,
    });
  }
  // Names are not unique, so `id` makes the order total and stable.
  return items.sort(
    (a, b) =>
      compareAsc(a.date, b.date) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
  );
}
