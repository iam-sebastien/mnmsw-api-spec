import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ArchitectureTour } from "./ArchitectureTour";

const matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");

afterEach(() => {
  window.history.replaceState(null, "", "/architecture");
  if (matchMediaDescriptor) Object.defineProperty(window, "matchMedia", matchMediaDescriptor);
  else Reflect.deleteProperty(window, "matchMedia");
});

function preferReducedMotion() {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn((query: string) => ({ matches: query.includes("reduce"), addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  });
}

const currentStep = () => screen.getByRole("navigation", { name: "Tour steps" }).querySelector("[aria-current='step']")?.textContent;

describe("architecture tour", () => {
  it("starts with the machine, and describes the picture in words", () => {
    window.history.replaceState(null, "", "/architecture");
    render(<ArchitectureTour />);

    expect(screen.getByRole("heading", { name: "Walk through the platform.", level: 2 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "One machine, seven virtual machines.", level: 3 })).toBeInTheDocument();
    expect(screen.getByText("Step 1 of 10")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /seven virtual machines standing on it/i })).toBeInTheDocument();
    expect(currentStep()).toContain("The machine");
  });

  it("moves forward with Next and the arrow keys, and remembers the step in the address", () => {
    window.history.replaceState(null, "", "/architecture");
    render(<ArchitectureTour />);

    fireEvent.click(screen.getByRole("button", { name: /Next: The cluster/ }));
    expect(screen.getByRole("heading", { name: "Three run the cluster, four run the work.", level: 3 })).toBeInTheDocument();
    expect(currentStep()).toContain("The cluster");
    expect(window.location.search).toBe("?tour=cluster");
    expect(screen.getByText("Step 2 of 10: The cluster")).toHaveAttribute("aria-live", "polite");

    fireEvent.keyDown(screen.getByRole("button", { name: /Next: A request/ }), { key: "ArrowRight" });
    expect(screen.getByRole("heading", { name: "A request comes in.", level: 3 })).toBeInTheDocument();
    expect(window.location.search).toBe("?tour=request");

    fireEvent.keyDown(screen.getByRole("button", { name: /Next: A change/ }), { key: "ArrowLeft" });
    expect(currentStep()).toContain("The cluster");
  });

  it("jumps to any step from its number", () => {
    window.history.replaceState(null, "", "/architecture");
    render(<ArchitectureTour />);

    fireEvent.click(screen.getByRole("button", { name: "Step 9: Backups" }));
    expect(screen.getByRole("heading", { name: "Backups, with their limit.", level: 3 })).toBeInTheDocument();
    expect(screen.getByText("Step 9 of 10")).toBeInTheDocument();
    expect(window.location.search).toBe("?tour=backups");
    expect(screen.getByText(/lifted above the cluster/)).toBeInTheDocument();
  });

  it("opens on the step named in the address, and Start again returns to the first", () => {
    window.history.replaceState(null, "", "/architecture?tour=whole");
    render(<ArchitectureTour />);

    expect(screen.getByRole("heading", { name: "The whole platform, on one host.", level: 3 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "In the picture", level: 4 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "GitOps repository" })).toHaveAttribute("href", expect.stringContaining("mnmsw-k8s"));
    fireEvent.click(screen.getByRole("button", { name: /Start again/ }));
    expect(currentStep()).toContain("The machine");
    expect(window.location.search).toBe("");
  });

  it("keeps Back focusable but inert on the first step", () => {
    window.history.replaceState(null, "", "/architecture");
    render(<ArchitectureTour />);

    const back = screen.getByRole("button", { name: "← Back" });
    expect(back).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(back);
    expect(currentStep()).toContain("The machine");
  });

  it("animates a step's movement only when motion is allowed, with a way to replay it", () => {
    window.history.replaceState(null, "", "/architecture?tour=request");
    const motion = render(<ArchitectureTour />);
    expect(motion.container.querySelector(".tour-flow__packet")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Replay the animation" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Next: A change/ }));
    expect(motion.container.querySelectorAll(".tour-flow.is-past .tour-flow__packet")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Step 6: Guard rails" }));
    expect(motion.container.querySelector(".tour-flow__packet")).toBeNull();
    expect(screen.queryByRole("button", { name: "Replay the animation" })).toBeNull();
    motion.unmount();

    preferReducedMotion();
    window.history.replaceState(null, "", "/architecture?tour=request");
    const { container } = render(<ArchitectureTour />);
    expect(container.querySelector(".tour-flow__packet")).toBeNull();
    expect(container.querySelector(".tour-scene")).toHaveClass("is-reduced");
    expect(screen.queryByRole("button", { name: "Replay the animation" })).toBeNull();
  });

  it("shows no internal addresses or node names on any step", () => {
    window.history.replaceState(null, "", "/architecture");
    const { container } = render(<ArchitectureTour />);
    for (let step = 0; step < 10; step += 1) {
      expect(container.textContent ?? "").not.toMatch(/(?:\d{1,3}\.){3}\d{1,3}|\.svc\b|\.ts\.net|lab\.internal|k8s-(?:cp|wrk)\d+/i);
      fireEvent.click(screen.getByRole("button", { name: /Next|Start again/ }));
    }
  });
});
