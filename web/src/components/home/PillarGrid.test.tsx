import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PLATFORM_PAGES } from "@/content/platform";

const gpu = vi.hoisted(() => ({
  available: true,
  fail: false,
  stages: [] as Array<{ options: { reducedMotion: boolean }; register: any; turn: any; dispose: any }>,
}));

vi.mock("@/hooks/useMotion", () => ({ webglAvailable: () => gpu.available }));
vi.mock("@/effects/pillar3d/stage", () => ({
  createPillarStage: (options: { reducedMotion: boolean }) => {
    if (gpu.fail) throw new Error("no context");
    const stage = { options, register: vi.fn(() => vi.fn()), turn: vi.fn(), dispose: vi.fn() };
    gpu.stages.push(stage);
    return stage;
  },
}));

import { PillarGrid } from "./PillarGrid";

beforeEach(() => {
  gpu.available = true;
  gpu.fail = false;
  gpu.stages.length = 0;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("pillar grid", () => {
  it("is four cards that each link to their page, whatever the device can draw", () => {
    gpu.available = false;
    render(<PillarGrid reducedMotion={false} />);

    const cards = screen.getAllByRole("listitem");
    expect(cards).toHaveLength(PLATFORM_PAGES.length);
    cards.forEach((card, index) => {
      const page = PLATFORM_PAGES[index];
      expect(within(card).getByRole("link")).toHaveAttribute("href", page.path);
      expect(within(card).getByText(page.title)).toBeInTheDocument();
      expect(card).toHaveAttribute("data-flashlight");
      expect(card.querySelector(".flashlight__glow")).toHaveAttribute("aria-hidden", "true");
    });
  });

  it("has no artwork, no turn buttons and no 3D code when the device cannot draw", async () => {
    gpu.available = false;
    render(<PillarGrid reducedMotion={false} />);

    expect(document.querySelector("canvas")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(gpu.stages).toHaveLength(0);
  });

  it("reserves a decorative canvas in every card at once, and gives each its object and a turn button when ready", async () => {
    render(<PillarGrid reducedMotion={false} />);

    expect(document.querySelectorAll("canvas")).toHaveLength(4);
    document.querySelectorAll("canvas").forEach((canvas) => expect(canvas).toHaveAttribute("aria-hidden", "true"));
    expect(screen.queryByRole("button")).toBeNull(); // nothing to press until the objects are running

    const buttons = await screen.findAllByRole("button");
    expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual([
      "Turn the helm",
      "Turn the container",
      "Turn the padlock",
      "Turn the gauge",
    ]);

    const [stage] = gpu.stages;
    expect(stage.register.mock.calls.map(([kind]: [string]) => kind)).toEqual(["helm", "container", "padlock", "dial"]);
    stage.register.mock.calls.forEach(([, card, canvas]: [string, HTMLElement, HTMLCanvasElement], index: number) => {
      expect(card).toBe(screen.getAllByRole("listitem")[index]);
      expect(canvas).toBe(document.querySelectorAll("canvas")[index]);
    });
  });

  it("turns the object whose button was pressed, and nothing else", async () => {
    render(<PillarGrid reducedMotion={false} />);

    fireEvent.click(await screen.findByRole("button", { name: "Turn the padlock" }));

    const [stage] = gpu.stages;
    expect(stage.turn).toHaveBeenCalledTimes(1);
    expect(stage.turn).toHaveBeenCalledWith("padlock");
  });

  it("keeps the turn button out of the link, so the card is not a button inside a link", async () => {
    render(<PillarGrid reducedMotion={false} />);

    const button = await screen.findByRole("button", { name: "Turn the helm" });
    expect(button.closest("a")).toBeNull();
    expect(button.closest("li")).toBe(screen.getAllByRole("listitem")[0]);
  });

  it("passes reduced motion on, and starts the objects again if the preference changes", async () => {
    const { rerender } = render(<PillarGrid reducedMotion />);
    await screen.findAllByRole("button");
    expect(gpu.stages[0].options.reducedMotion).toBe(true);

    rerender(<PillarGrid reducedMotion={false} />);
    await waitFor(() => expect(gpu.stages).toHaveLength(2));
    expect(gpu.stages[0].dispose).toHaveBeenCalled();
    expect(gpu.stages[1].options.reducedMotion).toBe(false);
  });

  it("falls back to plain cards, and says why in the console, if the objects cannot start", async () => {
    gpu.fail = true;
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<PillarGrid reducedMotion={false} />);

    await waitFor(() => expect(document.querySelector("canvas")).toBeNull());
    expect(error).toHaveBeenCalledWith(expect.stringContaining("pillar objects"), expect.any(Error));
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getAllByRole("link")).toHaveLength(PLATFORM_PAGES.length);
  });

  it("shuts the objects down when the page goes", async () => {
    const { unmount } = render(<PillarGrid reducedMotion={false} />);
    await screen.findAllByRole("button");

    unmount();
    expect(gpu.stages[0].dispose).toHaveBeenCalledTimes(1);
  });

  it("starts nothing if the page goes before the 3D code has loaded", async () => {
    const { unmount } = render(<PillarGrid reducedMotion={false} />);
    unmount();

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(gpu.stages).toHaveLength(0);
  });
});
