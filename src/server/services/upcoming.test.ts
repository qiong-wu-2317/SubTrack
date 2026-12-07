import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/repo/db";
import { getUpcoming } from "@/server/services/upcoming";

const DAY = (iso: string) => new Date(`${iso}T00:00:00Z`);

async function addSubscription(data: {
  name: string;
  nextRenewalDate: Date;
  status?: string;
  trialEndDate?: Date;
}) {
  await db.subscription.create({
    data: {
      ...data,
      amountCents: 1000,
      currency: "USD",
      category: "streaming",
      billingCycle: "monthly",
      startDate: DAY("2026-01-01"),
    },
  });
}

describe("getUpcoming", () => {
  beforeEach(async () => {
    await db.fee.deleteMany();
    await db.subscription.deleteMany();
  });

  it("AC-10.7: reads stored renewal and trial-end dates as of the `now` passed in", async () => {
    await addSubscription({ name: "Stream", nextRenewalDate: DAY("2026-03-20") });
    await addSubscription({
      name: "Trial",
      status: "trial",
      trialEndDate: DAY("2026-04-10"),
      nextRenewalDate: DAY("2026-05-10"),
    });

    const march = await getUpcoming({ days: 7, now: new Date("2026-03-15T12:00:00Z") });
    expect(march.map((i) => i.name)).toEqual(["Stream"]);

    const april = await getUpcoming({ days: 7, now: new Date("2026-04-05T12:00:00Z") });
    expect(april.map((i) => [i.name, i.date])).toEqual([["Trial", DAY("2026-04-10")]]);
  });
});
