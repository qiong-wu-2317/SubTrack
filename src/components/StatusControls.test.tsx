import { describe, expect, it, vi } from "vitest";
import { StatusControls } from "@/components/StatusControls";
import type { SubscriptionStatus } from "@/lib/types";
import { render } from "../../tests/render";

vi.mock("@/server/services/subscriptions", () => ({}));

/** The `status` values the rendered buttons would submit, in order. */
function targets(status: SubscriptionStatus): string[] {
  const { html } = render(<StatusControls id="sub-1" status={status} />);
  // Attribute order is React's business, so look inside each button tag.
  return (html.match(/<button[^>]*>/g) ?? [])
    .filter((tag) => tag.includes('name="status"'))
    .map((tag) => /value="([a-z]+)"/.exec(tag)?.[1] ?? "");
}

describe("StatusControls", () => {
  it("AC-9.9 / BR-4: offers only the transitions allowed from the current status", () => {
    expect(targets("trial")).toEqual(["active", "cancelled"]);
    expect(targets("active")).toEqual(["paused", "cancelled"]);
    expect(targets("paused")).toEqual(["active"]);
    expect(targets("cancelled")).toEqual(["expired"]);
  });

  it("AC-9.9 / BR-4: an expired subscription has no status controls", () => {
    const { text } = render(<StatusControls id="sub-1" status="expired" />);

    expect(targets("expired")).toEqual([]);
    expect(text).toContain("Expired subscriptions can't be changed.");
  });

  it("AC-9.9 / US-2: buttons say what they do", () => {
    const { text } = render(<StatusControls id="sub-1" status="paused" />);
    expect(text).toContain("Resume");
    expect(render(<StatusControls id="sub-1" status="active" />).text).toMatch(/Pause.*Cancel/);
  });
});
