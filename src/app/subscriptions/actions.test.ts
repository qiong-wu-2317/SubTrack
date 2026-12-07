import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  changeStatusForm,
  deleteSubscription,
  deleteSubscriptionForm,
  saveSubscriptionForm,
  updateSubscription,
} from "@/app/subscriptions/actions";
import * as service from "@/server/services/subscriptions";

// The actions are a validation shell over the service; the service has its own integration test.
vi.mock("@/server/services/subscriptions", () => ({
  updateSubscription: vi.fn(),
  deleteSubscription: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
const updateService = vi.mocked(service.updateSubscription);
const deleteService = vi.mocked(service.deleteSubscription);

describe("subscription actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("AC-9.3 / US-2: a partial update is validated like US-1 before the service is called", async () => {
    const result = await updateSubscription("sub-1", {
      amountCents: 19.99,
      currency: "usd",
      startDate: "2026-13-01",
    });

    expect(result).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "amountCents must be an integer",
        fields: {
          amountCents: "amountCents must be an integer",
          currency: "currency must be a 3-letter uppercase ISO code",
          startDate: "must be a date (YYYY-MM-DD)",
        },
      },
    });
    expect(updateService).not.toHaveBeenCalled();
  });

  it("AC-9.3 / BR-2: a custom cycle still needs intervalDays in a partial update", async () => {
    const result = await updateSubscription("sub-1", { billingCycle: "custom" });

    expect("error" in result && result.error.fields).toEqual({
      intervalDays: "intervalDays is required for a custom cycle",
    });
    expect(updateService).not.toHaveBeenCalled();
  });

  it("AC-9.3 / US-2: a valid partial goes to the service as parsed values, with the request time", async () => {
    const saved = { data: { id: "sub-1" } } as Awaited<ReturnType<typeof service.updateSubscription>>;
    updateService.mockResolvedValue(saved);

    const result = await updateSubscription("sub-1", { name: "  Renamed ", endDate: "2026-06-30" });

    expect(result).toBe(saved);
    expect(updateService).toHaveBeenCalledTimes(1);
    const [id, changes, now] = updateService.mock.calls[0] ?? [];
    expect(id).toBe("sub-1");
    expect(changes).toEqual({ name: "Renamed", endDate: new Date("2026-06-30T00:00:00Z") });
    expect(now).toBeInstanceOf(Date);
    expect(revalidatePath).toHaveBeenCalled();
  });

  it("AC-9.3: service errors pass through unchanged and nothing is revalidated", async () => {
    const rejected = {
      error: { code: "INVALID_TRANSITION" as const, message: "Cannot change status from paused to cancelled" },
    };
    updateService.mockResolvedValue(rejected);

    expect(await updateSubscription("sub-1", { status: "cancelled" })).toBe(rejected);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("AC-9.3: delete validates the id before calling the service", async () => {
    const result = await deleteSubscription("");

    expect("error" in result && result.error.code).toBe("VALIDATION_ERROR");
    expect(deleteService).not.toHaveBeenCalled();
  });

  it("AC-9.3: a failure inside the service becomes a generic INTERNAL error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    deleteService.mockRejectedValue(new Error("disk full at /secret/path"));

    expect(await deleteSubscription("sub-1")).toEqual({
      error: { code: "INTERNAL", message: "Something went wrong" },
    });
  });

  describe("saveSubscriptionForm", () => {
    function form(fields: Record<string, string>): FormData {
      const data = new FormData();
      for (const [key, value] of Object.entries(fields)) data.set(key, value);
      return data;
    }

    const filled = {
      name: "StreamCo",
      vendor: "",
      category: "video",
      amountCents: "1299",
      currency: "USD",
      billingCycle: "monthly",
      intervalDays: "",
      startDate: "2026-01-01",
      nextRenewalDate: "2026-04-01",
      endDate: "",
      trialEndDate: "2026-02-01",
    };

    it("AC-9.8 / US-2: maps the edit form onto a partial update", async () => {
      updateService.mockResolvedValue({ data: { id: "sub-1" } } as Awaited<
        ReturnType<typeof service.updateSubscription>
      >);

      const state = await saveSubscriptionForm("sub-1", { status: "idle" }, form(filled));

      expect(state).toEqual({ status: "saved" });
      expect(updateService.mock.calls[0]?.[1]).toEqual({
        name: "StreamCo",
        vendor: null,
        category: "video",
        amountCents: 1299,
        currency: "USD",
        billingCycle: "monthly",
        intervalDays: null,
        startDate: new Date("2026-01-01T00:00:00Z"),
        nextRenewalDate: new Date("2026-04-01T00:00:00Z"),
        endDate: null,
        trialEndDate: new Date("2026-02-01T00:00:00Z"),
        autoRenew: false,
      });
    });

    it("AC-9.8 / BR-1: a decimal amount is rejected, not rounded", async () => {
      const state = await saveSubscriptionForm(
        "sub-1",
        { status: "idle" },
        form({ ...filled, amountCents: "12.99", autoRenew: "on" }),
      );

      expect(state).toEqual({
        status: "error",
        error: expect.objectContaining({
          code: "VALIDATION_ERROR",
          fields: { amountCents: "amountCents must be a number" },
        }),
      });
      expect(updateService).not.toHaveBeenCalled();
    });
  });

  describe("changeStatusForm", () => {
    it("AC-9.9 / BR-4: submits only the new status and reports the service's answer", async () => {
      const rejected = {
        error: { code: "INVALID_TRANSITION" as const, message: "Cannot change status from paused to cancelled" },
      };
      updateService.mockResolvedValue(rejected);
      const data = new FormData();
      data.set("status", "cancelled");

      const state = await changeStatusForm("sub-1", { status: "idle" }, data);

      expect(updateService.mock.calls[0]?.[1]).toEqual({ status: "cancelled" });
      expect(state).toEqual({ status: "error", error: rejected.error });
    });
  });

  describe("deleteSubscriptionForm", () => {
    it("AC-9.6 / US-2: refuses to delete without the confirmation box", async () => {
      const state = await deleteSubscriptionForm("sub-1", { status: "idle" }, new FormData());

      expect(state).toEqual({
        status: "error",
        error: {
          code: "VALIDATION_ERROR",
          message: "Tick the box to confirm the deletion",
          fields: { confirm: "Tick the box to confirm the deletion" },
        },
      });
      expect(deleteService).not.toHaveBeenCalled();
    });

    it("AC-9.6 / US-2: with confirmation, deletes and returns to the list", async () => {
      deleteService.mockResolvedValue({ data: { id: "sub-1" } });
      const data = new FormData();
      data.set("confirm", "on");

      await deleteSubscriptionForm("sub-1", { status: "idle" }, data);

      expect(deleteService).toHaveBeenCalledWith("sub-1");
      expect(redirect).toHaveBeenCalledWith("/subscriptions");
    });
  });
});
