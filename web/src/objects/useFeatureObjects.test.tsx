import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({ reduced: false, webgl: true, slow: false, wide: true }));
vi.mock("@/hooks/useMotion", () => ({
  useReducedMotion: () => env.reduced,
  webglAvailable: () => env.webgl,
  slowConnection: () => env.slow,
}));
vi.mock("@/hooks/useMediaQuery", () => ({ useMediaQuery: () => env.wide }));

const stage = vi.hoisted(() => ({ mount: vi.fn(), dispose: vi.fn(), options: null as null | { reduced: boolean; onLost: () => void } }));
vi.mock("./stage", () => ({
  mountStage: (list: HTMLElement, options: { reduced: boolean; onLost: () => void }) => {
    stage.options = options;
    stage.mount(list);
    return stage.dispose;
  },
}));

import { useFeatureObjects } from "./useFeatureObjects";

function Harness() {
  const objects = useFeatureObjects();
  return (
    <ul ref={objects.listRef} data-testid="list" data-on={String(objects.on)}>
      <li />
    </ul>
  );
}

const settled = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

beforeEach(() => {
  env.reduced = false;
  env.webgl = true;
  env.slow = false;
  env.wide = true;
  stage.mount.mockReset();
  stage.dispose.mockReset();
  stage.options = null;
});
afterEach(() => vi.restoreAllMocks());

describe("when the ledger gets its small objects", () => {
  it("hands the list to the drawing code once it is on the page", async () => {
    render(<Harness />);
    await settled();
    expect(screen.getByTestId("list")).toHaveAttribute("data-on", "true");
    expect(stage.mount).toHaveBeenCalledTimes(1);
    expect(stage.mount).toHaveBeenCalledWith(screen.getByTestId("list"));
    expect(stage.options?.reduced).toBe(false);
  });

  it("tells the drawing code about reduced motion, so each object is drawn once and never turns", async () => {
    env.reduced = true;
    render(<Harness />);
    await settled();
    expect(stage.options?.reduced).toBe(true);
  });

  it("puts everything away when the page is left", async () => {
    const view = render(<Harness />);
    await settled();
    view.unmount();
    expect(stage.dispose).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the browser cannot draw (or it is a phone, or low on memory)", () => { env.webgl = false; }],
    ["the connection is slow or Save-Data is on", () => { env.slow = true; }],
    ["the row has no room beside its words", () => { env.wide = false; }],
  ])("draws no objects and loads nothing when %s", async (_name, setup) => {
    setup();
    render(<Harness />);
    await settled();
    expect(screen.getByTestId("list")).toHaveAttribute("data-on", "false");
    expect(stage.mount).not.toHaveBeenCalled();
  });

  it("goes back to plain rows if the browser takes the graphics context away", async () => {
    render(<Harness />);
    await settled();
    expect(screen.getByTestId("list")).toHaveAttribute("data-on", "true");
    act(() => stage.options?.onLost());
    expect(screen.getByTestId("list")).toHaveAttribute("data-on", "false");
    expect(stage.dispose).toHaveBeenCalled();
  });
});
