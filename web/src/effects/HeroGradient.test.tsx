import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HeroGradient } from "./HeroGradient";

const motion = vi.hoisted(() => ({ webgl: true }));

vi.mock("../hooks/useMotion", () => ({ webglAvailable: () => motion.webgl }));
vi.mock("./HeroGradientCanvas", () => ({ default: () => <div data-testid="hero-canvas" /> }));

type ObserverCallback = (entries: Array<{ isIntersecting: boolean }>) => void;

describe("HeroGradient", () => {
  beforeEach(() => {
    motion.webgl = true;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("stays a static, decorative gradient when the visitor prefers reduced motion", () => {
    const { container } = render(<HeroGradient reducedMotion />);

    const host = container.querySelector(".hero-gradient");
    expect(host).toHaveAttribute("data-mode", "static");
    expect(host).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByTestId("hero-canvas")).toBeNull();
  });

  it("stays static without WebGL", () => {
    motion.webgl = false;
    const { container } = render(<HeroGradient reducedMotion={false} />);

    expect(container.querySelector(".hero-gradient")).toHaveAttribute("data-mode", "static");
    expect(screen.queryByTestId("hero-canvas")).toBeNull();
  });

  it("loads the shader canvas when motion and WebGL are available", async () => {
    const { container } = render(<HeroGradient reducedMotion={false} />);

    expect(container.querySelector(".hero-gradient")).toHaveAttribute("data-mode", "shader");
    expect(await screen.findByTestId("hero-canvas")).toBeInTheDocument();
  });

  it("mounts the canvas only while the hero is on screen", async () => {
    let report: ObserverCallback = () => undefined;
    const disconnect = vi.fn();
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: ObserverCallback) {
        report = callback;
      }
      observe() {}
      disconnect = disconnect;
    });

    const { unmount } = render(<HeroGradient reducedMotion={false} />);
    expect(screen.queryByTestId("hero-canvas")).toBeNull();

    act(() => report([{ isIntersecting: true }]));
    expect(await screen.findByTestId("hero-canvas")).toBeInTheDocument();

    act(() => report([{ isIntersecting: false }]));
    expect(screen.queryByTestId("hero-canvas")).toBeNull();

    unmount();
    expect(disconnect).toHaveBeenCalled();
  });
});
