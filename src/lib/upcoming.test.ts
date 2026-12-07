import { describe, expect, it } from "vitest";
import type { SubscriptionRecord, SubscriptionStatus } from "@/lib/types";
import { listUpcoming } from "@/lib/upcoming";
import { asCents } from "../../tests/fixtures";

// Late in the UTC day, so a test that used the time instead of the calendar day would fail.
const NOW = new Date("2026-03-15T22:30:00Z");
const DAY = (iso: string) => new Date(`${iso}T00:00:00Z`);

let seq = 0;
function sub(overrides: {
  id?: string;
  name?: string;
  nextRenewalDate: Date;
  status?: SubscriptionStatus;
}): SubscriptionRecord {
  seq += 1;
  return {
    id: overrides.id ?? `s${seq}`,
    name: overrides.name ?? `Sub ${seq}`,
    amountCents: asCents(1000),
    currency: "USD",
    category: "streaming",
    billingCycle: "monthly",
    intervalDays: null,
    status: overrides.status ?? "active",
    autoRenew: true,
    endDate: null,
    nextRenewalDate: overrides.nextRenewalDate,
    trialEndDate: null,
    fees: [],
  };
}

const names = (items: readonly { name: string }[]) => items.map((i) => i.name);

describe("listUpcoming", () => {
  it("AC-10.1 / BR-7: lists renewals in [today, today + days] by UTC calendar day, inclusive", () => {
    const subs = [
      sub({ name: "yesterday", nextRenewalDate: DAY("2026-03-14") }),
      sub({ name: "today", nextRenewalDate: DAY("2026-03-15") }),
      sub({ name: "last day", nextRenewalDate: DAY("2026-03-22") }),
      sub({ name: "day after window", nextRenewalDate: DAY("2026-03-23") }),
    ];
    expect(names(listUpcoming(subs, { now: NOW, days: 7 }))).toEqual(["today", "last day"]);
  });
});
