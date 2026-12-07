import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteSubscription, updateSubscription } from "@/app/subscriptions/actions";
import * as service from "@/server/services/subscriptions";

// The actions are a validation shell over the service; the service has its own integration test.
vi.mock("@/server/services/subscriptions", () => ({
  updateSubscription: vi.fn(),
  deleteSubscription: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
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
});
