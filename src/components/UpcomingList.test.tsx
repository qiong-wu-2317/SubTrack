import { describe, expect, it } from "vitest";
import { UpcomingList } from "@/components/UpcomingList";
import type { UpcomingItem } from "@/lib/upcoming";
import { asCents } from "../../tests/fixtures";
import { count, render } from "../../tests/render";

const item = (overrides: Partial<UpcomingItem> = {}): UpcomingItem => ({
  id: "s1",
  name: "StreamFlix",
  date: new Date("2026-03-17T00:00:00Z"),
  amountCents: asCents(1599),
  currency: "USD",
  ...overrides,
});

describe("UpcomingList", () => {
  it("AC-10.5 / BR-7: each row shows name, calendar date and amount in its currency", () => {
    const { html, text } = render(
      <UpcomingList
        days={30}
        items={[item(), item({ id: "s2", name: "Gym", amountCents: asCents(3780), currency: "EUR" })]}
      />,
    );
    expect(count(html, "<li")).toBe(2);
    expect(text).toContain("StreamFlix");
    // A calendar day stored at UTC midnight must not shift to the previous day in western zones.
    expect(text).toContain("Mar 17, 2026");
    expect(text).toContain("$15.99");
    expect(text).toContain("Gym");
    expect(text).toContain("€37.80");
  });

  it("AC-10.5: shows an empty state naming the window", () => {
    const { text } = render(<UpcomingList days={7} items={[]} />);
    expect(text).toContain("No renewals in the next 7 days.");
  });
});
