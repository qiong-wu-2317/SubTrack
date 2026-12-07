import { beforeEach, describe, expect, it, vi } from "vitest";
import DashboardPage, { dynamic } from "@/app/page";
import { getSpendSummary } from "@/server/services/summary";
import { getUpcoming } from "@/server/services/upcoming";
import { asCents, currencySummary } from "../../tests/fixtures";
import { count, render } from "../../tests/render";

// The page is a thin shell over the services; each service has its own integration test.
vi.mock("@/server/services/summary", () => ({ getSpendSummary: vi.fn() }));
vi.mock("@/server/services/upcoming", () => ({ getUpcoming: vi.fn() }));
const mockedSummary = vi.mocked(getSpendSummary);
const mockedUpcoming = vi.mocked(getUpcoming);

const summary = (currency: string, monthly: number) =>
  currencySummary({ currency, monthlyCents: asCents(monthly), activeCount: 1 });

/** The opening tag of the link to `href`, so attributes can be checked in any order. */
function linkTag(html: string, href: string): string {
  const escapedHref = href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return html.match(new RegExp(`<a [^>]*href="${escapedHref}"[^>]*>`))?.[0] ?? "";
}

async function renderPage(searchParams: Record<string, string> = {}) {
  return render(await DashboardPage({ searchParams: Promise.resolve(searchParams) }));
}

describe("dashboard page", () => {
  beforeEach(() => {
    mockedSummary.mockReset();
    mockedUpcoming.mockReset();
    mockedUpcoming.mockResolvedValue([]);
  });

  it("AC-10.8: the Upcoming section defaults to 30 days and links to 7 / 30", async () => {
    mockedSummary.mockResolvedValue([]);
    const { html, text } = await renderPage();
    expect(text).toContain("Upcoming");
    expect(mockedUpcoming).toHaveBeenCalledWith({ days: 30, now: expect.any(Date) });
    expect(linkTag(html, "/?days=7")).not.toContain("aria-current");
    expect(linkTag(html, "/?days=30")).toContain('aria-current="page"');
  });

  it("AC-10.8: ?days=7 narrows the window; an invalid value falls back to 30", async () => {
    mockedSummary.mockResolvedValue([]);
    const { html } = await renderPage({ days: "7" });
    expect(mockedUpcoming).toHaveBeenLastCalledWith(expect.objectContaining({ days: 7 }));
    expect(linkTag(html, "/?days=7")).toContain('aria-current="page"');
    expect(linkTag(html, "/?days=30")).not.toContain("aria-current");

    await renderPage({ days: "abc" });
    expect(mockedUpcoming).toHaveBeenLastCalledWith(expect.objectContaining({ days: 30 }));
  });

  it("US-3: asks the service for every currency as of the request time", async () => {
    mockedSummary.mockResolvedValue([]);
    await renderPage();
    expect(mockedSummary).toHaveBeenCalledTimes(1);
    const input = mockedSummary.mock.calls[0]?.[0];
    expect(input?.now).toBeInstanceOf(Date);
    expect(input?.currency).toBeUndefined();
  });

  it("AC-3.8: renders per request so BR-5 always uses today's date", () => {
    expect(dynamic).toBe("force-dynamic");
  });

  it("shows an empty state when there are no active subscriptions", async () => {
    mockedSummary.mockResolvedValue([]);
    const { text } = await renderPage();
    expect(text).toContain("No active subscriptions yet.");
  });

  it("BR-6: renders one card per currency, in the service's order", async () => {
    mockedSummary.mockResolvedValue([summary("EUR", 1999), summary("USD", 12366)]);
    const { html, text } = await renderPage();
    // Count currency cards by their label; the page has other sections (Upcoming).
    expect(count(html, 'aria-labelledby="summary-')).toBe(2);
    expect(text.indexOf("EUR")).toBeLessThan(text.indexOf("USD"));
    expect(text).toContain("€19.99");
    expect(text).toContain("$123.66");
    expect(text).not.toContain("No active subscriptions yet.");
  });

  it("AC-9.10 / US-2: links to the subscription list", async () => {
    mockedSummary.mockResolvedValue([]);
    const { html } = await renderPage();
    expect(html).toContain('href="/subscriptions"');
  });
});
