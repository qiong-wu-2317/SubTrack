import { beforeEach, describe, expect, it } from "vitest";
import { cents } from "@/lib/money";
import { db } from "@/server/repo/db";
import { createPayment, listPaymentsForSubscription } from "@/server/repo/payments";

const DAY = (iso: string) => new Date(`${iso}T00:00:00Z`);

async function addSubscription(name: string): Promise<string> {
  const row = await db.subscription.create({
    data: {
      name,
      amountCents: 1599,
      currency: "USD",
      billingCycle: "monthly",
      startDate: DAY("2026-01-17"),
      nextRenewalDate: DAY("2026-03-17"),
    },
  });
  return row.id;
}

describe("payments repo", () => {
  beforeEach(async () => {
    // Payments and fees cascade with their subscription.
    await db.subscription.deleteMany();
  });

  it("US-6 / BR-1: records a payment and reads it back with integer amountCents", async () => {
    const subscriptionId = await addSubscription("StreamFlix");

    const created = await createPayment({
      subscriptionId,
      amountCents: cents(1599),
      currency: "USD",
      paidAt: new Date("2026-02-17T09:30:00Z"),
      periodStartDate: DAY("2026-02-17"),
      periodEndDate: DAY("2026-03-16"),
    });

    const payments = await listPaymentsForSubscription(subscriptionId);
    expect(payments).toEqual([
      {
        id: created.id,
        subscriptionId,
        amountCents: 1599,
        currency: "USD",
        paidAt: new Date("2026-02-17T09:30:00Z"),
        periodStartDate: DAY("2026-02-17"),
        periodEndDate: DAY("2026-03-16"),
      },
    ]);
    expect(Number.isInteger(payments[0]?.amountCents)).toBe(true);
  });

  it("US-6: lists a subscription's payments oldest first, and only its own", async () => {
    const mine = await addSubscription("StreamFlix");
    const other = await addSubscription("CloudBox");
    const base = { amountCents: cents(1599), currency: "USD" };
    await createPayment({
      ...base,
      subscriptionId: mine,
      paidAt: new Date("2026-03-17T08:00:00Z"),
      periodStartDate: DAY("2026-03-17"),
      periodEndDate: DAY("2026-04-16"),
    });
    await createPayment({
      ...base,
      subscriptionId: mine,
      paidAt: new Date("2026-02-17T08:00:00Z"),
      periodStartDate: DAY("2026-02-17"),
      periodEndDate: DAY("2026-03-16"),
    });
    await createPayment({
      ...base,
      subscriptionId: other,
      paidAt: new Date("2026-02-01T08:00:00Z"),
      periodStartDate: DAY("2026-02-01"),
      periodEndDate: DAY("2026-02-28"),
    });

    const payments = await listPaymentsForSubscription(mine);
    expect(payments.map((p) => p.paidAt.toISOString())).toEqual([
      "2026-02-17T08:00:00.000Z",
      "2026-03-17T08:00:00.000Z",
    ]);
  });

  it("US-6: deleting a subscription cascades its payments (API.md deleteSubscription)", async () => {
    const subscriptionId = await addSubscription("StreamFlix");
    await createPayment({
      subscriptionId,
      amountCents: cents(1599),
      currency: "USD",
      paidAt: new Date("2026-02-17T09:30:00Z"),
      periodStartDate: DAY("2026-02-17"),
      periodEndDate: DAY("2026-03-16"),
    });
    expect(await listPaymentsForSubscription(subscriptionId)).toHaveLength(1);

    await db.subscription.delete({ where: { id: subscriptionId } });

    expect(await listPaymentsForSubscription(subscriptionId)).toEqual([]);
  });
});
