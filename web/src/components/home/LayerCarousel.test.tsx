import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useMotion", () => ({ useReducedMotion: () => false, webglAvailable: () => false }));

import { LAYERS } from "@/content/layers";
import { PORTFOLIO_PROFILE } from "@/content/profile";
import { LayerCarousel } from "./LayerCarousel";

const index = () => document.querySelector(".orbit-layer__index")?.textContent;

function setup(reducedMotion = true) {
  render(<LayerCarousel reducedMotion={reducedMotion} />);
  return screen.getByRole("region", { name: "Platform layers" });
}

describe("layer carousel", () => {
  it("starts on the foundation layer with its links, facts and the index", () => {
    setup();

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(`${PORTFOLIO_PROFILE.name}${PORTFOLIO_PROFILE.role}.`);
    expect(index()).toBe("Layer 01 / 06");
    expect(screen.getByRole("heading", { level: 2, name: LAYERS[0].title })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Inside the cluster/ })).toHaveAttribute("href", "/kubernetes");
    expect(screen.getByText("3 nodes")).toBeInTheDocument();

    const choices = within(screen.getByRole("group", { name: "Choose a layer" })).getAllByRole("button");
    expect(choices.map((button) => button.textContent)).toEqual(LAYERS.map((layer) => layer.name));
    expect(choices[0]).toHaveAttribute("aria-current", "true");
  });

  it("steps with the arrows, wrapping both ways, and announces the layer", () => {
    setup();

    fireEvent.click(screen.getByRole("button", { name: "Previous layer: Signals" }));
    expect(index()).toBe("Layer 06 / 06");
    fireEvent.click(screen.getByRole("button", { name: "Next layer: Foundation" }));
    fireEvent.click(screen.getByRole("button", { name: "Next layer: Traffic" }));
    expect(index()).toBe("Layer 02 / 06");
    expect(screen.getByText(/^Layer 2 of 6: Traffic\./)).toHaveAttribute("aria-live", "polite");
  });

  it("jumps to a layer chosen by name", () => {
    setup();

    fireEvent.click(screen.getByRole("button", { name: "Data" }));
    expect(index()).toBe("Layer 05 / 06");
    expect(screen.getByRole("button", { name: "Data" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("button", { name: "Foundation" })).not.toHaveAttribute("aria-current");
  });

  it("turns with the arrow keys, but not while typing, with modifiers, or from elsewhere on the page", () => {
    const outside = document.createElement("input");
    const elsewhere = document.createElement("button");
    document.body.append(outside, elsewhere);
    setup();

    fireEvent.keyDown(document.body, { key: "ArrowRight" });
    expect(index()).toBe("Layer 02 / 06");
    fireEvent.keyDown(document.body, { key: "ArrowLeft" });
    fireEvent.keyDown(document.body, { key: "ArrowLeft" });
    expect(index()).toBe("Layer 06 / 06");

    fireEvent.keyDown(outside, { key: "ArrowRight" });
    fireEvent.keyDown(elsewhere, { key: "ArrowRight" });
    fireEvent.keyDown(document.body, { key: "ArrowRight", metaKey: true });
    fireEvent.keyDown(document.body, { key: "ArrowDown" });
    expect(index()).toBe("Layer 06 / 06");

    fireEvent.keyDown(screen.getByRole("button", { name: "Data" }), { key: "ArrowRight" });
    expect(index()).toBe("Layer 01 / 06");
    outside.remove();
    elsewhere.remove();
  });

  it("turns with a sideways drag or swipe past a quarter step, and ignores vertical scrolling", () => {
    const hero = setup();
    Object.defineProperty(hero, "clientWidth", { configurable: true, value: 1000 });

    fireEvent.pointerDown(hero, { pointerId: 1, clientX: 600, clientY: 300, pointerType: "touch" });
    fireEvent.pointerMove(hero, { pointerId: 1, clientX: 500, clientY: 305 });
    expect(hero).toHaveClass("is-dragging");
    fireEvent.pointerMove(hero, { pointerId: 1, clientX: 450, clientY: 305 });
    fireEvent.pointerUp(hero, { pointerId: 1, clientX: 450, clientY: 305 });
    expect(index()).toBe("Layer 02 / 06");
    expect(hero).not.toHaveClass("is-dragging");

    // Too short: the orbit springs back.
    fireEvent.pointerDown(hero, { pointerId: 2, clientX: 600, clientY: 300 });
    fireEvent.pointerMove(hero, { pointerId: 2, clientX: 650, clientY: 300 });
    fireEvent.pointerUp(hero, { pointerId: 2, clientX: 650, clientY: 300 });
    expect(index()).toBe("Layer 02 / 06");

    // A rightward drag goes back; a cancelled one does nothing.
    fireEvent.pointerDown(hero, { pointerId: 3, clientX: 300, clientY: 300 });
    fireEvent.pointerMove(hero, { pointerId: 3, clientX: 420, clientY: 300 });
    fireEvent.pointerUp(hero, { pointerId: 3, clientX: 420, clientY: 300 });
    expect(index()).toBe("Layer 01 / 06");
    fireEvent.pointerDown(hero, { pointerId: 4, clientX: 600, clientY: 300 });
    fireEvent.pointerMove(hero, { pointerId: 4, clientX: 300, clientY: 300 });
    fireEvent.pointerCancel(hero, { pointerId: 4, clientX: 300, clientY: 300 });
    expect(index()).toBe("Layer 01 / 06");

    // Mostly vertical: a page scroll.
    fireEvent.pointerDown(hero, { pointerId: 5, clientX: 600, clientY: 300 });
    fireEvent.pointerMove(hero, { pointerId: 5, clientX: 560, clientY: 100 });
    fireEvent.pointerUp(hero, { pointerId: 5, clientX: 400, clientY: 100 });
    expect(index()).toBe("Layer 01 / 06");

    // Presses on links and buttons stay clicks.
    fireEvent.pointerDown(screen.getByRole("button", { name: "Data" }), { pointerId: 6, clientX: 600, clientY: 300 });
    fireEvent.pointerMove(hero, { pointerId: 6, clientX: 200, clientY: 300 });
    fireEvent.pointerUp(hero, { pointerId: 6, clientX: 200, clientY: 300 });
    expect(index()).toBe("Layer 01 / 06");
  });

  it("turns once per sideways trackpad gesture", () => {
    const hero = setup();

    fireEvent.wheel(hero, { deltaX: 40, deltaY: 2 });
    fireEvent.wheel(hero, { deltaX: 40, deltaY: 2 });
    expect(index()).toBe("Layer 02 / 06");
    fireEvent.wheel(hero, { deltaX: 2, deltaY: 60 });
    expect(index()).toBe("Layer 02 / 06");
  });

  it("draws the CSS orbit when there is no WebGL, and moves it with the selection", () => {
    vi.useFakeTimers();
    try {
      setup(false);
      const orbs = () => [...document.querySelectorAll<HTMLElement>(".orbit-orb")];
      expect(orbs()).toHaveLength(6);
      expect(document.querySelector(".orbit-fallback")).not.toHaveClass("is-hidden");
      const before = orbs()[0].style.transform;

      fireEvent.click(screen.getByRole("button", { name: "Next layer: Traffic" }));
      act(() => vi.advanceTimersByTime(3000));
      expect(orbs()[0].style.transform).not.toBe(before);
      expect(Number(orbs()[1].style.zIndex)).toBeGreaterThan(Number(orbs()[0].style.zIndex));
    } finally {
      vi.useRealTimers();
    }
  });
});
