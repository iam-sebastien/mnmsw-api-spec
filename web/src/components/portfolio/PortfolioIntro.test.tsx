import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PlatformLayers, PortfolioIntro } from "./PortfolioIntro";

describe("portfolio introduction", () => {
  it("shows the role, platform facts and hiring actions", () => {
    render(<PortfolioIntro />);
    expect(screen.getByRole("heading", { level: 1, name: /Sebastien/ })).toBeInTheDocument();
    expect(screen.getByText("Platform engineer")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View selected work" })).toHaveAttribute("href", "#selected-work");
    expect(screen.getByRole("link", { name: "Discuss a role" })).toHaveAttribute("href", "#contact");
    expect(screen.getByRole("link", { name: "Explore the lab" })).toHaveAttribute("href", "/explore");
    expect(screen.getByText("Cluster nodes")).toBeInTheDocument();
  });

  it("loads the interactive view only when opened", () => {
    const { container } = render(<PlatformLayers reducedMotion />);
    const details = container.querySelector("details")!;
    expect(screen.queryByRole("group", { name: "Choose a layer" })).not.toBeInTheDocument();
    details.open = true;
    fireEvent(details, new Event("toggle"));
    expect(screen.getByRole("group", { name: "Choose a layer" })).toBeInTheDocument();
    details.open = false;
    fireEvent(details, new Event("toggle"));
    expect(screen.queryByRole("group", { name: "Choose a layer" })).not.toBeInTheDocument();
  });
});
