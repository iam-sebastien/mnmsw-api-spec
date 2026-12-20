import { act, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PIPELINE_STAGES, PROMOTION_STEPS } from "@/content/home";
import { PipelineWalk } from "./PipelineWalk";
import { PromotionFlow } from "./PromotionFlow";

function matchWide(matches: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("pipeline walk", () => {
  it("lists every stage in order as a native scrolling row on narrow screens or with reduced motion", () => {
    matchWide(false);
    render(<PipelineWalk reducedMotion={false} />);

    const stages = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(stages.map((stage) => within(stage).getByRole("heading").textContent)).toEqual(PIPELINE_STAGES.map((stage) => stage.title));
    expect(screen.getByRole("link", { name: /How delivery works/ })).toHaveAttribute("href", "/ci-cd");
    expect(document.querySelector(".pipeline-walk")).not.toHaveClass("is-pinned");
    expect(document.querySelector(".pipeline-walk__rail")).toBeNull();
  });

  it("stays a plain row on wide screens when motion is reduced", () => {
    matchWide(true);
    render(<PipelineWalk reducedMotion />);
    expect(document.querySelector(".pipeline-walk")).not.toHaveClass("is-pinned");
  });

  it("pins on wide screens and moves the stages and the digest token with the scroll", () => {
    matchWide(true);
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    const flush = () => act(() => { while (frames.length) frames.shift()?.(0); });

    const { unmount } = render(<PipelineWalk reducedMotion={false} />);
    const section = document.querySelector<HTMLElement>(".pipeline-walk")!;
    const track = document.querySelector<HTMLElement>(".pipeline-walk__track")!;
    Object.defineProperty(track, "scrollWidth", { configurable: true, value: 3000 });
    Object.defineProperty(document.querySelector(".pipeline-walk__viewport")!, "clientWidth", { configurable: true, value: 1000 });
    let top = 0;
    vi.spyOn(section, "getBoundingClientRect").mockImplementation(() => ({ top } as DOMRect));

    expect(section).toHaveClass("is-pinned");
    expect(document.querySelector(".pipeline-walk__token")).toBeInTheDocument();

    top = -1000;
    window.dispatchEvent(new Event("scroll"));
    flush();
    expect(section.style.getPropertyValue("--walk-progress")).toBe("0.5000");
    expect(track.style.transform).toBe("translate3d(-1000px, 0px, 0px)");
    expect(section.style.height).toBe(`${window.innerHeight + 2000}px`);
    expect(document.querySelector(".pipeline-stage.is-active h3")).toHaveTextContent(PIPELINE_STAGES[3].title);

    top = -5000;
    window.dispatchEvent(new Event("resize"));
    flush();
    expect(section.style.getPropertyValue("--walk-progress")).toBe("1.0000");
    expect(document.querySelector(".pipeline-stage.is-active h3")).toHaveTextContent(PIPELINE_STAGES.at(-1)!.title);

    unmount();
    expect(section.style.height).toBe("");
    expect(track.style.transform).toBe("");
  });
});

describe("promotion flow", () => {
  it("lists the steps with their gates and shows the first in the illustration", () => {
    render(<PromotionFlow />);

    const steps = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(steps.map((step) => within(step).getByRole("heading").textContent)).toEqual(PROMOTION_STEPS.map((step) => step.title));
    expect(steps[0]).toHaveClass("is-active");
    const panel = document.querySelector(".promotion__panel")!;
    expect(panel).toHaveAttribute("aria-hidden", "true");
    expect(panel).toHaveTextContent("Illustration");
    expect(panel.querySelector(".is-current")).toHaveTextContent(PROMOTION_STEPS[0].env);
  });

  it("follows the step in the middle of the screen", () => {
    let notify: IntersectionObserverCallback = () => undefined;
    const observe = vi.fn();
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: IntersectionObserverCallback) { notify = callback; }
      observe = observe;
      disconnect = vi.fn();
    });
    render(<PromotionFlow />);
    expect(observe).toHaveBeenCalledTimes(PROMOTION_STEPS.length);

    const steps = within(screen.getByRole("list")).getAllByRole("listitem");
    act(() => notify([
      { target: steps[0], isIntersecting: false },
      { target: steps[2], isIntersecting: true },
    ] as unknown as IntersectionObserverEntry[], {} as IntersectionObserver));

    expect(steps[2]).toHaveClass("is-active");
    expect(steps[0]).not.toHaveClass("is-active");
    const current = document.querySelector(".promotion__panel .is-current")!;
    expect(current).toHaveTextContent(PROMOTION_STEPS[2].env);
    expect(current).toHaveTextContent(PROMOTION_STEPS[2].panel[2]);
  });
});
