import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import TopologyCanvas from "./TopologyCanvas";

const { useFrame } = vi.hoisted(() => ({ useFrame: vi.fn() }));

vi.mock("@react-three/fiber", () => ({
  useFrame,
  Canvas: ({ children, className, ...props }: { children: ReactNode; className?: string; [key: string]: unknown }) => (
    <div data-testid="r3f-canvas" data-class={className} data-quality={JSON.stringify(props.gl)}>{children}</div>
  ),
}));

describe("3D topology renderer", () => {
  beforeEach(() => useFrame.mockClear());

  it("renders a low-power R3F canvas and actual selectable nodes", () => {
    const onSelect = vi.fn();
    const { container } = render(<TopologyCanvas
      nodes={[{ name: "cp-a", ready: true }, { name: "worker-b", ready: false }]}
      selected="cp-a"
      onSelect={onSelect}
    />);

    expect(screen.getByTestId("r3f-canvas")).toHaveAttribute("data-class", "topology-renderer");
    expect(screen.getByTestId("r3f-canvas")).toHaveAttribute("data-quality", JSON.stringify({
      alpha: true,
      antialias: false,
      powerPreference: "low-power",
    }));
    expect(container.querySelectorAll("mesh")).toHaveLength(2);
    fireEvent.click(container.querySelectorAll("mesh")[1]);
    expect(onSelect).toHaveBeenCalledWith("worker-b");
    expect(useFrame).toHaveBeenCalledOnce();
  });
});
