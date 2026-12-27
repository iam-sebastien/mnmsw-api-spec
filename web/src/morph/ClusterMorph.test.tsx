import { act, fireEvent, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicApplication } from "@/api/status";
import type { MorphBus } from "./bus";
import { LIVE_LINK, MORPH_TITLE, PANE_NOTE, UNREACHABLE, WAITING, liveLine, structureLine } from "./content";

const env = vi.hoisted(() => ({ reduced: false, webgl: true, slow: false }));
vi.mock("@/hooks/useMotion", () => ({
  useReducedMotion: () => env.reduced,
  webglAvailable: () => env.webgl,
  slowConnection: () => env.slow,
}));

interface SceneProps {
  layout: { points: unknown[] };
  bus: MorphBus;
  onLost: () => void;
}
const scene = vi.hoisted(() => ({ props: null as unknown, fail: false }));
vi.mock("./MorphScene", () => ({
  default: function MorphSceneStub(props: SceneProps) {
    if (scene.fail) throw new Error("no context");
    scene.props = props;
    useEffect(() => props.bus.attach(() => undefined), [props.bus]);
    return <div data-testid="morph-scene" data-points={props.layout.points.length} />;
  },
}));

import { ClusterMorph } from "./ClusterMorph";

const app = (name: string, project: string, health: PublicApplication["health"] = "Healthy"): PublicApplication => ({
  name,
  project,
  namespace: name,
  sync: "Synced",
  health,
  auto: true,
});
const APPS = [
  app("alpha", "platform"), app("bravo", "platform"), app("charlie", "platform", "Progressing"),
  app("delta", "delivery"), app("echo", "delivery", "Degraded"),
  app("foxtrot", "security"),
];

const sceneProps = () => scene.props as SceneProps;
let stageTop = 0;

beforeEach(() => {
  env.reduced = false;
  env.webgl = true;
  env.slow = false;
  scene.fail = false;
  scene.props = null;
  stageTop = 0;
  window.innerHeight = 800;
  // A touch screen: the front is told where the page is as it is. The easing for a mouse has its own tests below.
  pointer(false);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const stage = this.classList.contains("morph__stage");
    return { top: stage ? stageTop : 0, height: stage ? 2400 : 0, bottom: 0, left: 0, right: 0, width: 0, x: 0, y: 0, toJSON: () => ({}) };
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Whether the visitor has a mouse (a fine pointer) or a touch screen. */
const pointer = (fine: boolean) =>
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("pointer: fine") ? fine : false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }));

const scrollTo = (top: number) => {
  stageTop = top;
  act(() => {
    fireEvent.scroll(window);
  });
};

const caption = (state: "live" | "structure") => document.querySelector<HTMLElement>(`.morph__caption [data-state="${state}"]`);

describe("without a feed", () => {
  it("says so, and draws nothing rather than something made up", () => {
    render(<ClusterMorph applications={undefined} loading={false} />);
    expect(screen.getByText(UNREACHABLE)).toBeInTheDocument();
    expect(screen.queryByTestId("morph-scene")).not.toBeInTheDocument();
    expect(document.querySelector(".morph__canvas")).toBeNull();
    expect(document.querySelector(".morph")).toHaveAttribute("data-mode", "list");
    expect(screen.getByRole("link", { name: /Open the live cluster/ })).toHaveAttribute("href", LIVE_LINK.href);
  });

  it("says it is reading while the first answer is awaited", () => {
    render(<ClusterMorph applications={undefined} loading />);
    expect(screen.getByText(WAITING)).toBeInTheDocument();
    expect(screen.queryByText(UNREACHABLE)).not.toBeInTheDocument();
  });

  it("treats an empty list as no feed", () => {
    render(<ClusterMorph applications={[]} loading={false} />);
    expect(screen.getByText(UNREACHABLE)).toBeInTheDocument();
  });

  it("is a labelled section with the live page's title", () => {
    render(<ClusterMorph applications={undefined} loading={false} />);
    expect(screen.getByRole("region", { name: MORPH_TITLE })).toBeInTheDocument();
  });
});

describe("as a list (no graphics, a phone, or a slow connection)", () => {
  it("gives one row for each project, with its count and a dot for each application", () => {
    env.webgl = false;
    render(<ClusterMorph applications={APPS} loading={false} />);
    const rows = screen.getAllByRole("listitem");
    expect(rows.map((row) => row.querySelector(".morph__project")?.textContent)).toEqual(["platform3", "delivery2", "security1"]);
    expect(screen.getByRole("img", { name: "3 applications, 2 healthy" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "2 applications, 1 healthy" })).toBeInTheDocument();
    expect(document.querySelectorAll(".morph__dot")).toHaveLength(APPS.length);
    expect(document.querySelector('.morph__dot[data-tone="bad"]')).not.toBeNull();
    expect(screen.queryByTestId("morph-scene")).not.toBeInTheDocument();
  });

  it("reads the live line once, since the rows already carry the grouping", () => {
    env.webgl = false;
    render(<ClusterMorph applications={APPS} loading={false} />);
    expect(screen.getByText("6 applications, 4 healthy")).toBeInTheDocument();
    expect(screen.queryByText(/in 3 projects/)).not.toBeInTheDocument();
    expect(screen.queryByText(/means nothing else/)).not.toBeInTheDocument();
    expect(screen.queryByText(PANE_NOTE)).not.toBeInTheDocument(); // there is no pane in a list
  });

  it("does not load the scene on a slow connection or with Save-Data", () => {
    env.slow = true;
    render(<ClusterMorph applications={APPS} loading={false} />);
    expect(document.querySelector(".morph")).toHaveAttribute("data-mode", "list");
    expect(screen.queryByTestId("morph-scene")).not.toBeInTheDocument();
  });

  it("becomes the picture when the feed arrives after the page", async () => {
    const view = render(<ClusterMorph applications={undefined} loading />);
    expect(screen.queryByTestId("morph-scene")).not.toBeInTheDocument();
    view.rerender(<ClusterMorph applications={APPS} loading={false} />);
    expect(await screen.findByTestId("morph-scene")).toHaveAttribute("data-points", "6");
  });
});

describe("scrolling through the stage", () => {
  it("draws the scene for the screen only: hidden from assistive technology, with the numbers said once in words", async () => {
    render(<ClusterMorph applications={APPS} loading={false} />);
    await screen.findByTestId("morph-scene");
    expect(document.querySelector(".morph__canvas")).toHaveAttribute("aria-hidden", "true");
    expect(document.querySelector(".morph__caption")).toHaveAttribute("aria-hidden", "true");
    expect(document.querySelector(".morph__sr")?.textContent).toBe("6 applications, 4 healthy. 6 applications in 3 projects.");
    expect(document.querySelector(".morph")).toHaveAttribute("data-mode", "scrub");
  });

  it("starts solid: the live line shows, the structure line is hidden, and the scene is told 0", async () => {
    render(<ClusterMorph applications={APPS} loading={false} />);
    await screen.findByTestId("morph-scene");
    expect(sceneProps().bus.progress()).toBe(0);
    expect(Number(caption("live")!.style.opacity)).toBe(1);
    expect(caption("live")!.style.visibility).toBe("visible");
    expect(caption("structure")!.style.visibility).toBe("hidden");
  });

  it("tells the scene how far it is, and swaps the lines, as the page scrolls on and back", async () => {
    render(<ClusterMorph applications={APPS} loading={false} />);
    await screen.findByTestId("morph-scene");

    scrollTo(-1200);
    expect(sceneProps().bus.progress()).toBeCloseTo(0.75);
    expect(caption("structure")!.style.visibility).toBe("visible");
    expect(Number(caption("structure")!.style.opacity)).toBe(1);
    expect(caption("live")!.style.visibility).toBe("hidden");

    scrollTo(-1600);
    expect(sceneProps().bus.progress()).toBe(1);

    scrollTo(-400);
    expect(sceneProps().bus.progress()).toBeCloseTo(0.25);
    expect(caption("live")!.style.visibility).toBe("visible");
    expect(caption("structure")!.style.visibility).toBe("hidden");
  });

  it("holds a caption in neither place at the swap, so two lines are never printed over each other", async () => {
    render(<ClusterMorph applications={APPS} loading={false} />);
    await screen.findByTestId("morph-scene");
    scrollTo(-800);
    expect(sceneProps().bus.progress()).toBeCloseTo(0.5);
    expect(caption("live")!.style.visibility).toBe("hidden");
    expect(caption("structure")!.style.visibility).toBe("hidden");
  });

  it("measures again when the window is resized", async () => {
    render(<ClusterMorph applications={APPS} loading={false} />);
    await screen.findByTestId("morph-scene");
    stageTop = -800;
    act(() => {
      fireEvent(window, new Event("resize"));
    });
    expect(sceneProps().bus.progress()).toBeCloseTo(0.5);
  });

  it("stops listening when the section leaves", async () => {
    const view = render(<ClusterMorph applications={APPS} loading={false} />);
    await screen.findByTestId("morph-scene");
    const bus = sceneProps().bus;
    view.unmount();
    stageTop = -1200;
    act(() => {
      fireEvent.scroll(window);
    });
    expect(bus.progress()).toBe(0);
  });

  it("says what the pane is while the pane is crossing the cloud, and not before or after", async () => {
    render(<ClusterMorph applications={APPS} loading={false} />);
    await screen.findByTestId("morph-scene");
    const note = () => screen.getByText(PANE_NOTE);

    // The front is outside the cloud at both ends, so there is no pane and nothing to say about it.
    expect(note().style.visibility).toBe("hidden");
    scrollTo(-800);
    expect(note().style.visibility).toBe("visible");
    expect(Number(note().style.opacity)).toBe(1);
    scrollTo(-1600);
    expect(note().style.visibility).toBe("hidden");
    scrollTo(0);
    expect(note().style.visibility).toBe("hidden");
  });

  it("keeps the pane's note out of the reading order: it describes a picture that is hidden from assistive technology", async () => {
    render(<ClusterMorph applications={APPS} loading={false} />);
    await screen.findByTestId("morph-scene");
    expect(screen.getByText(PANE_NOTE)).toHaveAttribute("aria-hidden", "true");
  });

  it("names the place note and the way on, in order", async () => {
    render(<ClusterMorph applications={APPS} loading={false} />);
    await screen.findByTestId("morph-scene");
    expect(screen.getByText("Points sit by project. Where one stands means nothing else.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open the live cluster/ })).toHaveAttribute("href", "/live");
  });
});

describe("with reduced motion", () => {
  it("holds one composed pose, half solid and half wire, and does not follow the scroll", async () => {
    env.reduced = true;
    render(<ClusterMorph applications={APPS} loading={false} />);
    await screen.findByTestId("morph-scene");
    expect(document.querySelector(".morph")).toHaveAttribute("data-mode", "still");
    expect(sceneProps().bus.progress()).toBe(0.5);

    scrollTo(-1600);
    expect(sceneProps().bus.progress()).toBe(0.5);
  });

  it("reads both lines in the page, one under the other, as ordinary text", async () => {
    env.reduced = true;
    render(<ClusterMorph applications={APPS} loading={false} />);
    await screen.findByTestId("morph-scene");
    expect(screen.getByText("6 applications, 4 healthy")).toBeVisible();
    expect(screen.getByText("6 applications in 3 projects")).toBeVisible();
    expect(document.querySelector(".morph__caption")).not.toHaveAttribute("aria-hidden");
    expect(document.querySelector(".morph__sr")).toBeNull();
  });
});

describe("when the scene cannot be had", () => {
  it("falls back to the list if the graphics context is lost", async () => {
    render(<ClusterMorph applications={APPS} loading={false} />);
    await screen.findByTestId("morph-scene");
    act(() => sceneProps().onLost());
    expect(screen.queryByTestId("morph-scene")).not.toBeInTheDocument();
    expect(document.querySelector(".morph")).toHaveAttribute("data-mode", "list");
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("falls back to the list if the scene throws while it starts", async () => {
    scene.fail = true;
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<ClusterMorph applications={APPS} loading={false} />);
    await vi.waitFor(() => expect(document.querySelector(".morph")).toHaveAttribute("data-mode", "list"));
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    error.mockRestore();
  });
});

describe("loading only when near", () => {
  it("fetches the scene when the section comes within a screen or two, and lets go of it when it has long gone", async () => {
    type Callback = (entries: { isIntersecting: boolean }[]) => void;
    let notify: Callback = () => undefined;
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: Callback) {
        notify = callback;
      }
      observe() {}
      disconnect() {}
    });
    render(<ClusterMorph applications={APPS} loading={false} />);
    expect(screen.queryByTestId("morph-scene")).not.toBeInTheDocument();

    act(() => notify([{ isIntersecting: true }]));
    expect(await screen.findByTestId("morph-scene")).toBeInTheDocument();

    act(() => notify([{ isIntersecting: false }]));
    expect(screen.queryByTestId("morph-scene")).not.toBeInTheDocument();
  });
});

describe("the words", () => {
  it("count what the feed returned, with the right number for one", () => {
    const one = { total: 1, healthy: 1, synced: 1, attention: 0 };
    expect(liveLine(one)).toBe("1 application, 1 healthy");
    expect(structureLine(one, 1)).toBe("1 application in 1 project");
    expect(structureLine({ total: 12, healthy: 11, synced: 11, attention: 1 }, 4)).toBe("12 applications in 4 projects");
  });
});

describe("easing the front for a mouse", () => {
  /** Animation frames, run by hand: each call to `frame` is one 16 ms frame. */
  const queue: FrameRequestCallback[] = [];
  let clock = 0;
  const frame = () => {
    clock += 16;
    const due = queue.splice(0);
    act(() => { for (const callback of due) callback(performance.now() + clock); });
  };

  beforeEach(() => {
    queue.length = 0;
    clock = 0;
    pointer(true);
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => queue.push(callback));
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
  });

  it("shows where the page is at first, then closes on each new position over a few frames instead of jumping", async () => {
    render(<ClusterMorph applications={APPS} loading={false} />);
    await screen.findByTestId("morph-scene");
    expect(sceneProps().bus.progress()).toBe(0);

    scrollTo(-1200);
    expect(sceneProps().bus.progress()).toBe(0);
    frame();
    expect(sceneProps().bus.progress()).toBeGreaterThan(0);
    expect(sceneProps().bus.progress()).toBeLessThan(0.75);
    for (let i = 0; i < 60 && queue.length; i++) frame();
    expect(sceneProps().bus.progress()).toBeCloseTo(0.75, 4);
    expect(caption("structure")!.style.visibility).toBe("visible");
  });

  it("asks for no more frames once it has arrived, so a page at rest draws nothing", async () => {
    render(<ClusterMorph applications={APPS} loading={false} />);
    await screen.findByTestId("morph-scene");
    scrollTo(-1200);
    for (let i = 0; i < 60 && queue.length; i++) frame();

    expect(queue).toHaveLength(0);
  });

  it("does not ease a touch screen, which has its own momentum", async () => {
    pointer(false);
    render(<ClusterMorph applications={APPS} loading={false} />);
    await screen.findByTestId("morph-scene");

    scrollTo(-1200);
    expect(sceneProps().bus.progress()).toBeCloseTo(0.75);
    expect(queue).toHaveLength(0);
  });
});
