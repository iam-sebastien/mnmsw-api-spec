import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({ fine: true, reduced: false }));
vi.mock("@/hooks/useMediaQuery", () => ({ useMediaQuery: () => env.fine }));
vi.mock("@/hooks/useMotion", () => ({ useReducedMotion: () => env.reduced }));

import { CursorRing, FINE_POINTER } from "./CursorRing";

let frames: Map<number, FrameRequestCallback>;
let next: number;
beforeEach(() => {
  env.fine = true;
  env.reduced = false;
  frames = new Map();
  next = 1;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.set(next, callback);
    return next++;
  });
  vi.stubGlobal("cancelAnimationFrame", (handle: number) => frames.delete(handle));
});
afterEach(() => vi.unstubAllGlobals());

const flush = (times = 1) => {
  for (let index = 0; index < times; index += 1) {
    const pending = [...frames.values()];
    frames.clear();
    act(() => pending.forEach((callback) => callback(0)));
  }
};
const mouse = (target: Element | Document, x: number, y: number, pointerType = "mouse") => {
  const event = new MouseEvent("pointermove", { clientX: x, clientY: y, bubbles: true });
  Object.defineProperty(event, "pointerType", { value: pointerType });
  act(() => void target.dispatchEvent(event));
};

describe("the cursor ring", () => {
  it("is for a mouse that can hover, and only then", () => {
    expect(FINE_POINTER).toBe("(hover: hover) and (pointer: fine)");
    env.fine = false;
    expect(render(<CursorRing />).container.firstChild).toBeNull();
  });

  it("is not drawn with reduced motion", () => {
    env.reduced = true;
    expect(render(<CursorRing />).container.firstChild).toBeNull();
  });

  it("is decoration: hidden from assistive technology and out of the way of a click", () => {
    const { container } = render(<CursorRing />);
    const ring = container.querySelector(".cursor-ring");
    expect(ring?.getAttribute("aria-hidden")).toBe("true");
    expect(ring?.textContent).toBe("");
  });

  it("appears where the mouse first is, then trails it", () => {
    const { container } = render(<CursorRing />);
    const ring = container.querySelector<HTMLElement>(".cursor-ring")!;
    mouse(document, 200, 100);
    expect(ring.dataset.shown).toBe("true");
    flush();
    expect(ring.style.transform).toBe("translate3d(200px, 100px, 0px)");
    mouse(document, 300, 100);
    flush();
    const [moved] = /translate3d\(([\d.]+)px/.exec(ring.style.transform)!.slice(1).map(Number);
    expect(moved).toBeGreaterThan(200);
    expect(moved).toBeLessThan(300);
    flush(60);
    expect(Number(/translate3d\(([\d.]+)px/.exec(ring.style.transform)![1])).toBeCloseTo(300, 0);
  });

  it("asks for frames only while it is catching up", () => {
    render(<CursorRing />);
    mouse(document, 10, 10);
    flush();
    expect(frames.size).toBe(0);
    mouse(document, 400, 10);
    expect(frames.size).toBe(1);
    flush(80);
    expect(frames.size).toBe(0);
  });

  it("swells over what can be pressed and relaxes elsewhere", () => {
    const { container } = render(
      <div>
        <a href="/x">go</a>
        <p>text</p>
      </div>,
    );
    document.body.append(container);
    const ring = render(<CursorRing />).container.querySelector<HTMLElement>(".cursor-ring")!;
    mouse(container.querySelector("a")!, 5, 5);
    expect(ring.dataset.hot).toBe("true");
    mouse(container.querySelector("p")!, 5, 5);
    expect(ring.dataset.hot).toBe("false");
  });

  it("ignores touch and pen", () => {
    const { container } = render(<CursorRing />);
    const ring = container.querySelector<HTMLElement>(".cursor-ring")!;
    mouse(document, 50, 50, "touch");
    mouse(document, 60, 60, "pen");
    expect(ring.dataset.shown).toBe("false");
    expect(frames.size).toBe(0);
  });

  it("goes away when the mouse leaves the window or the window loses focus", () => {
    const { container } = render(<CursorRing />);
    const ring = container.querySelector<HTMLElement>(".cursor-ring")!;
    mouse(document, 50, 50);
    act(() => void document.documentElement.dispatchEvent(new Event("pointerleave")));
    expect(ring.dataset.shown).toBe("false");
    mouse(document, 70, 70);
    expect(ring.dataset.shown).toBe("true");
    act(() => void fireEvent.blur(window));
    expect(ring.dataset.shown).toBe("false");
  });

  it("leaves nothing listening once it is gone", () => {
    const remove = vi.spyOn(document, "removeEventListener");
    const view = render(<CursorRing />);
    mouse(document, 5, 5);
    view.unmount();
    expect(remove).toHaveBeenCalledWith("pointermove", expect.any(Function));
    expect(frames.size).toBe(0);
  });
});
