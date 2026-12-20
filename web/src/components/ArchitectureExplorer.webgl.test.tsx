import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("../hooks/useMotion", () => ({
  useReducedMotion: () => false,
  webglAvailable: () => true,
}));

vi.mock("./ArchitectureCanvas", () => ({
  default: ({ selected, onSelect }: { selected: string; onSelect: (id: string) => void }) => (
    <div data-testid="architecture-canvas" data-selected={selected}>
      <button type="button" onClick={() => onSelect("jenkins")}>Select Jenkins from 3D map</button>
    </div>
  ),
}));

import { ArchitectureExplorer } from "./ArchitectureExplorer";

describe("public architecture explorer 3D enhancement", () => {
  it("loads the canvas when WebGL and motion are available and syncs selection", async () => {
    render(<ArchitectureExplorer />);

    const canvas = await screen.findByTestId("architecture-canvas");
    expect(canvas).toHaveAttribute("data-selected", "source");

    fireEvent.click(screen.getByRole("button", { name: "Select Jenkins from 3D map" }));

    expect(screen.getByRole("heading", { name: "Jenkins release pipeline", level: 3 })).toBeInTheDocument();
    expect(screen.getByTestId("architecture-canvas")).toHaveAttribute("data-selected", "jenkins");
  });
});
