import { describe, expect, it, vi } from "vitest";
import { DeleteSubscriptionForm } from "@/components/DeleteSubscriptionForm";
import { render } from "../../tests/render";

vi.mock("@/server/services/subscriptions", () => ({}));

describe("DeleteSubscriptionForm", () => {
  it("AC-9.6 / US-2: deleting needs an explicit, required confirmation that names what is lost", () => {
    const { html, text } = render(<DeleteSubscriptionForm id="sub-1" name="StreamCo" />);

    const checkbox = (html.match(/<input[^>]*>/g) ?? []).find((tag) => tag.includes('name="confirm"'));
    expect(checkbox).toBeDefined();
    expect(checkbox).toContain('type="checkbox"');
    expect(checkbox).toContain("required");
    expect(checkbox).not.toContain("checked");
    expect(text).toContain("permanently deletes StreamCo and all of its fees");
    expect(text).toContain("cannot be undone");
    expect(text).toContain("Delete subscription");
  });
});
