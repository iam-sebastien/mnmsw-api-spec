import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { EXPLORE_STOPS } from "@/content/explore";
import { ExplorePage } from "./ExplorePage";

afterEach(() => window.history.replaceState({}, "", "/"));

describe("public homelab guide", () => {
  it("opens with the cluster and updates the case study and evidence links for each area", () => {
    render(<ExplorePage />);
    expect(screen.getByRole("heading", { level: 1, name: "Explore the homelab." })).toBeInTheDocument();
    const options = within(screen.getByRole("group", { name: "Choose a lab area" }));
    for (const stop of EXPLORE_STOPS) {
      const button = options.getByRole("button", { name: new RegExp(stop.name) });
      fireEvent.click(button);
      expect(button).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByRole("heading", { name: stop.title })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: stop.action })).toHaveAttribute("href", stop.page);
      expect(screen.getByRole("link", { name: stop.sourceLabel })).toHaveAttribute("href", stop.source);
    }
  });

  it("supports keyboard selection in the illustration", () => {
    render(<ExplorePage />);
    const area = screen.getByRole("button", { name: "Select Delivery in illustration" });
    fireEvent.keyDown(area, { key: "Enter" });
    expect(area).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("heading", { name: "Follow one change to staging." })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("button", { name: "Select Recovery in illustration" }), { key: " " });
    expect(screen.getByRole("heading", { name: "Compare a restore with the original." })).toBeInTheDocument();
  });

  it("opens a shared area and updates the address when another area is selected", () => {
    window.history.replaceState({}, "", "/explore#signals");
    render(<ExplorePage />);
    expect(screen.getByRole("heading", { name: "See how the platform is observed." })).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole("group", { name: "Choose a lab area" })).getByRole("button", { name: /Recovery/ }));
    expect(window.location.hash).toBe("#recovery");
    window.history.replaceState({}, "", "/explore#signals");
    fireEvent.popState(window);
    expect(screen.getByRole("heading", { name: "See how the platform is observed." })).toBeInTheDocument();
  });
});
