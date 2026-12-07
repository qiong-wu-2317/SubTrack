import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SubscriptionsPage, { dynamic } from "@/app/subscriptions/page";
import type { SubscriptionRecord } from "@/lib/types";
import { listSubscriptions } from "@/server/services/subscriptions";
import { asCents } from "../../../tests/fixtures";
import { render } from "../../../tests/render";

vi.mock("@/server/services/subscriptions", () => ({ listSubscriptions: vi.fn() }));
const mockedList = vi.mocked(listSubscriptions);

function record(overrides: Partial<SubscriptionRecord>): SubscriptionRecord {
  return {
    id: "sub-1",
    name: "StreamCo",
    category: "video",
    currency: "USD",
    amountCents: asCents(1299),
    billingCycle: "monthly",
    intervalDays: null,
    status: "active",
    autoRenew: true,
    endDate: null,
    nextRenewalDate: new Date("2026-04-01T00:00:00Z"),
    trialEndDate: null,
    fees: [],
    ...overrides,
  };
}

async function renderPage() {
  return render(await SubscriptionsPage());
}

describe("subscriptions list page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-15T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("AC-9.10 / US-2: lists every subscription, linking to its edit page", async () => {
    mockedList.mockResolvedValue([
      record({ id: "a1", name: "CloudBox", currency: "EUR", amountCents: asCents(999), billingCycle: "yearly" }),
      record({ id: "b2", name: "StreamCo", status: "paused" }),
    ]);

    const { html, text } = await renderPage();

    expect(html).toContain('href="/subscriptions/a1"');
    expect(html).toContain('href="/subscriptions/b2"');
    expect(text).toMatch(/CloudBox .*€9\.99 \/ yearly.*StreamCo .*\$12\.99 \/ monthly/);
    expect(text).toMatch(/StreamCo .*paused/);
  });

  it("AC-9.10 / BR-5: shows the status as of the request time", async () => {
    mockedList.mockResolvedValue([
      record({ status: "active", autoRenew: false, endDate: new Date("2026-03-01T00:00:00Z") }),
    ]);

    const { text } = await renderPage();

    expect(text).toContain("expired");
    expect(text).not.toMatch(/\bactive\b/);
  });

  it("AC-9.10: shows an empty state with no subscriptions", async () => {
    mockedList.mockResolvedValue([]);
    expect((await renderPage()).text).toContain("No subscriptions yet.");
  });

  it("AC-9.10 / BR-5: renders per request", () => {
    expect(dynamic).toBe("force-dynamic");
  });
});
