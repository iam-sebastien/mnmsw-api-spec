import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/usePublicStatus", () => ({ usePublicStatus: () => ({ status: "unavailable", checked_at: null, loading: false, stale: true }) }));

import { LivePage } from "./LivePage";

describe("live page", () => {
  it("has one heading, the live view, and four ways further in, all links to real pages", () => {
    render(<LivePage />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("The cluster, live.");
    const ways = within(screen.getByRole("heading", { level: 2, name: "Go further" }).closest("section")!).getAllByRole("link");
    expect(ways.map((link) => link.getAttribute("href"))).toEqual(["/ci-cd/run", "/devsecops/admission", "/kubernetes/restore-drill", "/environment"]);
  });

  it("names no private host or address", () => {
    const { container } = render(<LivePage />);
    expect(container.textContent).not.toMatch(/ts\.net|lab\.internal|10\.10\.|\.svc|metrics/);
  });
});
