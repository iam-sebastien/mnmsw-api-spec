import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const scene = vi.hoisted(() => ({ fail: false }));

vi.mock("@/hooks/useMotion", () => ({ useReducedMotion: () => false, webglAvailable: () => true }));

vi.mock("./OrbitScene", () => ({
  default: function OrbitSceneStub({ position, running, onReady }: { position: number; running: boolean; onReady: () => void }) {
    if (scene.fail) throw new Error("no context");
    useEffect(() => onReady(), [onReady]);
    return <div data-testid="orbit-scene" data-position={position} data-running={String(running)} />;
  },
}));

import { LayerCarousel } from "./LayerCarousel";

afterEach(() => {
  scene.fail = false;
});

describe("layer carousel with WebGL", () => {
  it("loads the 3D scene, hides the CSS orbit once it is ready, and passes the selection on", async () => {
    render(<LayerCarousel reducedMotion={false} />);

    const canvas = await screen.findByTestId("orbit-scene");
    expect(canvas).toHaveAttribute("data-position", "0");
    expect(canvas).toHaveAttribute("data-running", "true");
    await waitFor(() => expect(document.querySelector(".orbit-fallback")).toHaveClass("is-hidden"));

    fireEvent.click(screen.getByRole("button", { name: "Security" }));
    expect(screen.getByTestId("orbit-scene")).toHaveAttribute("data-position", "3");
  });

  it("keeps the CSS orbit when the scene cannot start", async () => {
    scene.fail = true;
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<LayerCarousel reducedMotion={false} />);

    await vi.waitFor(() => expect(error).toHaveBeenCalled());
    expect(screen.queryByTestId("orbit-scene")).not.toBeInTheDocument();
    expect(document.querySelector(".orbit-fallback")).not.toHaveClass("is-hidden");
    expect(screen.getByRole("heading", { level: 2 })).toBeInTheDocument();
    error.mockRestore();
  });
});
