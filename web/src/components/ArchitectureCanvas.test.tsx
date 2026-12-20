import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import ArchitectureCanvas from "./ArchitectureCanvas";

const { useFrame } = vi.hoisted(() => ({ useFrame: vi.fn() }));

vi.mock("@react-three/fiber", () => ({
  useFrame,
  Canvas: ({ children, className }: { children: ReactNode; className?: string }) => (
    <div data-testid="r3f-canvas" data-class={className}>{children}</div>
  ),
}));

describe("public architecture 3D canvas", () => {
  it("renders the delivery/runtime network and maps a selected node back to the detail panel", () => {
    const onSelect = vi.fn();
    const { container, getByTestId } = render(<ArchitectureCanvas selected="source" onSelect={onSelect} />);

    expect(getByTestId("r3f-canvas")).toHaveAttribute("data-class", "architecture-canvas");
    expect(container.querySelectorAll("lineSegments")).toHaveLength(1);
    expect(container.querySelectorAll("mesh[name]")).toHaveLength(12);
    expect(container.querySelectorAll("mesh[name='source']")).toHaveLength(1);

    const source = container.querySelector("mesh[name='source']");
    expect(source).not.toBeNull();
    if (!source) throw new Error("Source node was not rendered");
    fireEvent.click(source);

    expect(onSelect).toHaveBeenCalledWith("source");
    expect(useFrame).toHaveBeenCalledOnce();
  });
});
