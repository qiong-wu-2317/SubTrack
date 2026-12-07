import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/repo/db";
import {
  deleteSubscription,
  listSubscriptions,
  updateSubscription,
} from "@/server/services/subscriptions";

const NOW = new Date("2026-03-15T12:00:00Z");
const DAY = (iso: string) => new Date(`${iso}T00:00:00Z`);

async function addSubscription(
  data: { name?: string; status?: string; autoRenew?: boolean; endDate?: Date; fees?: number } = {},
): Promise<string> {
  const { fees = 0, ...rest } = data;
  const row = await db.subscription.create({
    data: {
      name: "StreamCo",
      amountCents: 1299,
      currency: "USD",
      billingCycle: "monthly",
      startDate: DAY("2026-01-01"),
      nextRenewalDate: DAY("2026-04-01"),
      ...rest,
      fees: {
        create: Array.from({ length: fees }, () => ({
          kind: "tax",
          amountCents: 100,
          recurring: true,
        })),
      },
    },
  });
  return row.id;
}

async function storedStatus(id: string): Promise<string | undefined> {
  return (await db.subscription.findUnique({ where: { id } }))?.status;
}

describe("subscriptions service", () => {
  beforeEach(async () => {
    await db.fee.deleteMany();
    await db.subscription.deleteMany();
  });

  describe("updateSubscription", () => {
    it("AC-9.4 / BR-4: a disallowed transition returns INVALID_TRANSITION and changes nothing", async () => {
      const id = await addSubscription({ status: "paused" });

      const result = await updateSubscription(id, { status: "cancelled", name: "Renamed" }, NOW);

      expect(result).toEqual({
        error: {
          code: "INVALID_TRANSITION",
          message: "Cannot change status from paused to cancelled",
        },
      });
      const row = await db.subscription.findUnique({ where: { id } });
      expect(row?.status).toBe("paused");
      expect(row?.name).toBe("StreamCo");
    });

    it("AC-9.4 / BR-4: an allowed transition is saved", async () => {
      const id = await addSubscription({ status: "active" });

      const result = await updateSubscription(id, { status: "paused" }, NOW);

      expect("data" in result && result.data.status).toBe("paused");
      expect(await storedStatus(id)).toBe("paused");
    });

    it("AC-9.4: an unchanged status is not a transition, so other fields can be edited", async () => {
      const id = await addSubscription({ status: "trial" });

      const result = await updateSubscription(id, { status: "trial", name: "Renamed" }, NOW);

      expect("data" in result && result.data.name).toBe("Renamed");
    });

    it("AC-9.4 / BR-4, BR-5: an effectively expired subscription cannot be edited", async () => {
      const id = await addSubscription({
        status: "active",
        autoRenew: false,
        endDate: DAY("2026-03-01"),
      });

      const result = await updateSubscription(id, { name: "Renamed" }, NOW);

      expect(result).toEqual({
        error: {
          code: "INVALID_TRANSITION",
          message: "Expired subscriptions cannot be changed",
        },
      });
      expect((await db.subscription.findUnique({ where: { id } }))?.name).toBe("StreamCo");
    });
  });

  describe("deleteSubscription", () => {
    it("AC-9.5 / US-2: deleting removes the subscription and cascades its fees", async () => {
      const id = await addSubscription({ fees: 2 });
      const otherId = await addSubscription({ fees: 1 });

      const result = await deleteSubscription(id);

      expect(result).toEqual({ data: { id } });
      expect(await db.subscription.findUnique({ where: { id } })).toBeNull();
      expect(await db.fee.count({ where: { subscriptionId: id } })).toBe(0);
      expect(await db.fee.count({ where: { subscriptionId: otherId } })).toBe(1);
    });
  });

  it("AC-9.7 / US-2: an unknown id returns NOT_FOUND for update and delete", async () => {
    const notFound = { error: { code: "NOT_FOUND", message: "Subscription missing-id not found" } };

    expect(await updateSubscription("missing-id", { name: "X" }, NOW)).toEqual(notFound);
    expect(await deleteSubscription("missing-id")).toEqual(notFound);
  });

  it("AC-9.10 / US-2: lists every subscription by name, whatever its status", async () => {
    await addSubscription({ name: "Zeta", status: "expired" });
    await addSubscription({ name: "Alpha", status: "paused", fees: 1 });

    const list = await listSubscriptions();

    expect(list.map((s) => [s.name, s.status, s.fees.length])).toEqual([
      ["Alpha", "paused", 1],
      ["Zeta", "expired", 0],
    ]);
  });
});
