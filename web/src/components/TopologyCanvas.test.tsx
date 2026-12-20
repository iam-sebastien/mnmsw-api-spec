import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import TopologyCanvas from "./TopologyCanvas";

const { useFrame } = vi.hoisted(() => ({ useFrame: vi.fn() }));

vi.mock("@react-three/fiber", () => ({ useFrame }));
vi.mock("@shadergradient/react", () => ({
  ShaderGradientCanvas: ({ children, ...props }: { children: ReactNode; [key: string]: unknown }) => (
    <div data-testid="shader-gradient-canvas" data-quality={String(props.powerPreference)}>{children}</div>
  ),
  ShaderGradient: () => <div data-testid="shader-gradient" />,
}));

describe("3D topology renderer", () => {
  beforeEach(() => useFrame.mockClear());

  it("renders the ambient shader and actual selectable nodes in one canvas", () => {
    const onSelect = vi.fn();
    const { container } = render(<TopologyCanvas
      nodes={[{ name: "cp-a", ready: true }, { name: "worker-b", ready: false }]}
      selected="cp-a"
      onSelect={onSelect}
    />);

    expect(screen.getByTestId("shader-gradient-canvas")).toHaveAttribute("data-quality", "low-power");
    expect(screen.getByTestId("shader-gradient")).toBeInTheDocument();
    expect(container.querySelectorAll("mesh")).toHaveLength(2);
    fireEvent.click(container.querySelectorAll("mesh")[1]);
    expect(onSelect).toHaveBeenCalledWith("worker-b");
    expect(useFrame).toHaveBeenCalledOnce();
  });
});
