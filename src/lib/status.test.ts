import { describe, expect, it } from "vitest";
import { canTransition, effectiveStatus } from "@/lib/status";
import { SUBSCRIPTION_STATUSES, type SubscriptionStatus } from "@/lib/types";

const NOW = new Date("2026-03-15T12:00:00Z");

function sub(status: SubscriptionStatus, autoRenew: boolean, endDate: string | null) {
  return { status, autoRenew, endDate: endDate === null ? null : new Date(endDate) };
}

describe("effectiveStatus", () => {
  it("BR-5: non-renewing active subscription past its end date is expired", () => {
    expect(effectiveStatus(sub("active", false, "2026-03-14T00:00:00Z"), NOW)).toBe("expired");
  });

  it("BR-5: cancelled subscription past its end date is expired", () => {
    expect(effectiveStatus(sub("cancelled", false, "2026-01-01T00:00:00Z"), NOW)).toBe("expired");
  });

  it("BR-5: still active on the end date itself", () => {
    expect(effectiveStatus(sub("active", false, "2026-03-15T00:00:00Z"), NOW)).toBe("active");
  });

  it("BR-5: still active before the end date", () => {
    expect(effectiveStatus(sub("active", false, "2026-04-01T00:00:00Z"), NOW)).toBe("active");
  });

  it("BR-5: auto-renewing subscription does not expire", () => {
    expect(effectiveStatus(sub("active", true, "2026-01-01T00:00:00Z"), NOW)).toBe("active");
  });

  it("BR-5: no end date means no expiry", () => {
    expect(effectiveStatus(sub("active", false, null), NOW)).toBe("active");
  });

  it("BR-4: trial and paused never jump straight to expired", () => {
    expect(effectiveStatus(sub("trial", false, "2026-01-01T00:00:00Z"), NOW)).toBe("trial");
    expect(effectiveStatus(sub("paused", false, "2026-01-01T00:00:00Z"), NOW)).toBe("paused");
  });

  it("BR-4: expired is terminal", () => {
    expect(effectiveStatus(sub("expired", true, null), NOW)).toBe("expired");
  });
});

// BR-4: trial → active | cancelled; active ↔ paused; active → cancelled → expired.
const ALLOWED: ReadonlyArray<readonly [SubscriptionStatus, SubscriptionStatus]> = [
  ["trial", "active"],
  ["trial", "cancelled"],
  ["active", "paused"],
  ["paused", "active"],
  ["active", "cancelled"],
  ["cancelled", "expired"],
];

describe("canTransition", () => {
  it("AC-9.1 / BR-4: every listed transition is allowed", () => {
    for (const [from, to] of ALLOWED) {
      expect(canTransition(from, to), `${from} → ${to}`).toBe(true);
    }
  });

  it("AC-9.2 / BR-4: every other transition is rejected, and nothing leaves expired", () => {
    const allowed = new Set(ALLOWED.map(([from, to]) => `${from}>${to}`));
    for (const from of SUBSCRIPTION_STATUSES) {
      for (const to of SUBSCRIPTION_STATUSES) {
        if (allowed.has(`${from}>${to}`)) continue;
        expect(canTransition(from, to), `${from} → ${to}`).toBe(false);
      }
    }
    for (const to of SUBSCRIPTION_STATUSES) {
      expect(canTransition("expired", to), `expired → ${to}`).toBe(false);
    }
  });
});
