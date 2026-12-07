import { notFound } from "next/navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SubscriptionPage, { dynamic } from "@/app/subscriptions/[id]/page";
import type { SubscriptionDetail } from "@/lib/types";
import { getSubscription } from "@/server/services/subscriptions";
import { asCents } from "../../../../tests/fixtures";
import { render } from "../../../../tests/render";

// The page is a thin shell over the service; the service has its own integration test.
vi.mock("@/server/services/subscriptions", () => ({ getSubscription: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));
const mockedGet = vi.mocked(getSubscription);

const DAY = (iso: string) => new Date(`${iso}T00:00:00Z`);

function detail(overrides: Partial<SubscriptionDetail> = {}): SubscriptionDetail {
  return {
    id: "sub-1",
    name: "StreamCo",
    vendor: "Stream Inc",
    category: "video",
    currency: "USD",
    amountCents: asCents(1299),
    billingCycle: "monthly",
    intervalDays: null,
    status: "active",
    autoRenew: true,
    startDate: DAY("2026-01-01"),
    nextRenewalDate: DAY("2026-04-01"),
    endDate: null,
    trialEndDate: null,
    paymentMethodId: null,
    fees: [],
    ...overrides,
  };
}

async function renderPage(id = "sub-1") {
  return render(await SubscriptionPage({ params: Promise.resolve({ id }) }));
}

describe("subscription edit page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("AC-9.8 / US-2: shows an edit form prefilled with the stored values", async () => {
    mockedGet.mockResolvedValue(detail());

    const { html, text } = await renderPage();

    expect(mockedGet).toHaveBeenCalledWith("sub-1");
    expect(text).toContain("StreamCo");
    expect(html).toMatch(/<input[^>]*name="name"[^>]*value="StreamCo"/);
    expect(html).toMatch(/<input[^>]*name="vendor"[^>]*value="Stream Inc"/);
    expect(html).toMatch(/<input[^>]*name="amountCents"[^>]*value="1299"/);
    expect(html).toMatch(/<input[^>]*name="currency"[^>]*value="USD"/);
    expect(html).toMatch(/<option[^>]*value="monthly"[^>]*selected/);
    expect(html).toMatch(/<input[^>]*name="nextRenewalDate"[^>]*value="2026-04-01"/);
    expect(html).toMatch(/<input[^>]*name="autoRenew"[^>]*checked/);
  });

  it("AC-9.8 / BR-7: calendar days are shown as their UTC day", async () => {
    mockedGet.mockResolvedValue(detail({ endDate: DAY("2026-12-31") }));

    const { html } = await renderPage();

    expect(html).toMatch(/<input[^>]*name="endDate"[^>]*value="2026-12-31"/);
  });

  it("AC-9.8 / US-2: an unknown id renders the 404 page", async () => {
    mockedGet.mockResolvedValue(null);

    await expect(renderPage("missing")).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalled();
  });

  it("AC-9.8 / BR-5: renders per request so status uses today's date", () => {
    expect(dynamic).toBe("force-dynamic");
  });

  it("AC-9.9 / BR-5: status controls use the status as of the request time", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-15T12:00:00Z"));
    mockedGet.mockResolvedValue(detail({ autoRenew: false, endDate: DAY("2026-03-01") }));

    const { html, text } = await renderPage();

    expect(text).toContain("Status: expired");
    expect(html).not.toMatch(/<button[^>]*name="status"/);
  });

  it("AC-9.9 / US-2: an active subscription can be paused or cancelled from the page", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-15T12:00:00Z"));
    mockedGet.mockResolvedValue(detail());

    const { html, text } = await renderPage();

    expect(text).toContain("Status: active");
    const statusButtons = (html.match(/<button[^>]*>/g) ?? []).filter((tag) =>
      tag.includes('name="status"'),
    );
    expect(statusButtons.some((tag) => tag.includes('value="paused"'))).toBe(true);
  });

  it("AC-9.6 / US-2: the page offers delete behind its confirmation", async () => {
    mockedGet.mockResolvedValue(detail());

    const { text } = await renderPage();

    expect(text).toContain("permanently deletes StreamCo and all of its fees");
  });
});
