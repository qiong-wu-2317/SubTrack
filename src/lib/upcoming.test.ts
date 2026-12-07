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
  autoRenew?: boolean;
  endDate?: Date | null;
  trialEndDate?: Date | null;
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
    autoRenew: overrides.autoRenew ?? true,
    endDate: overrides.endDate ?? null,
    nextRenewalDate: overrides.nextRenewalDate,
    trialEndDate: overrides.trialEndDate ?? null,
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

  it("AC-10.2: sorts by date ascending, then name, then id", () => {
    const subs = [
      sub({ id: "b", name: "Zed", nextRenewalDate: DAY("2026-03-20") }),
      sub({ id: "c", name: "Beta", nextRenewalDate: DAY("2026-03-18") }),
      sub({ id: "z", name: "Alpha", nextRenewalDate: DAY("2026-03-18") }),
      sub({ id: "a", name: "Alpha", nextRenewalDate: DAY("2026-03-18") }),
      sub({ id: "d", name: "Late", nextRenewalDate: DAY("2026-03-16") }),
    ];
    const ids = listUpcoming(subs, { now: NOW, days: 30 }).map((i) => i.id);
    expect(ids).toEqual(["d", "a", "z", "c", "b"]);
  });

  it("AC-10.3 / BR-5 / BR-8: only plans that will actually renew are listed", () => {
    const renews = DAY("2026-03-20");
    const subs = [
      sub({ name: "active", nextRenewalDate: renews }),
      sub({ name: "trial", status: "trial", nextRenewalDate: renews }),
      sub({ name: "paused", status: "paused", nextRenewalDate: renews }),
      sub({ name: "cancelled", status: "cancelled", nextRenewalDate: renews }),
      sub({ name: "expired", status: "expired", nextRenewalDate: renews }),
      // BR-5: effectiveStatus says expired once the end date has passed.
      sub({
        name: "ended",
        autoRenew: false,
        endDate: DAY("2026-03-14"),
        nextRenewalDate: renews,
      }),
      // Not expired yet, but it will not renew; its end is a US-5 expiry event.
      sub({
        name: "not renewing",
        autoRenew: false,
        endDate: DAY("2026-03-31"),
        nextRenewalDate: renews,
      }),
    ];
    expect(names(listUpcoming(subs, { now: NOW, days: 30 }))).toEqual(["active", "trial"]);
  });

  it("AC-10.4 / BR-8: a trial is listed on its trial end, else on its next renewal", () => {
    const subs = [
      // The first charge comes when the trial ends, even if nextRenewalDate says otherwise.
      sub({
        name: "ends in window",
        status: "trial",
        trialEndDate: DAY("2026-03-17"),
        nextRenewalDate: DAY("2026-05-01"),
      }),
      sub({
        name: "ends after window",
        status: "trial",
        trialEndDate: DAY("2026-04-30"),
        nextRenewalDate: DAY("2026-03-16"),
      }),
      sub({ name: "no trial end", status: "trial", nextRenewalDate: DAY("2026-03-19") }),
    ];
    const items = listUpcoming(subs, { now: NOW, days: 7 });
    expect(items.map((i) => [i.name, i.date])).toEqual([
      ["ends in window", DAY("2026-03-17")],
      ["no trial end", DAY("2026-03-19")],
    ]);
  });

  it("AC-10.5 / BR-9: each item carries its charge (amount + recurring fees) and currency", () => {
    const withFees: SubscriptionRecord = {
      ...sub({ id: "f", name: "Gym", nextRenewalDate: DAY("2026-03-16") }),
      amountCents: asCents(3500),
      currency: "EUR",
      fees: [
        { kind: "tax", amountCents: asCents(280), recurring: true },
        { kind: "setup", amountCents: asCents(4900), recurring: false },
      ],
    };
    expect(listUpcoming([withFees], { now: NOW, days: 7 })).toEqual([
      { id: "f", name: "Gym", date: DAY("2026-03-16"), amountCents: 3780, currency: "EUR" },
    ]);
  });
});
