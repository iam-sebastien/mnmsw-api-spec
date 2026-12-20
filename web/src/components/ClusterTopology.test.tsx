import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClusterTopology } from "./ClusterTopology";

describe("ClusterTopology fallback", () => {
  it("renders only the API-provided nodes when WebGL is unavailable", () => {
    render(<ClusterTopology
      nodes={[{ name: "cp-a", ready: true }, { name: "worker-b", ready: false }]}
      selected="cp-a"
      onSelect={vi.fn()}
      webglAvailable={false}
      reducedMotion={false}
    />);

    expect(screen.getByRole("list", { name: /cluster nodes/i })).toBeInTheDocument();
    const nodeList = screen.getByRole("list", { name: /cluster nodes/i });
    expect(within(nodeList).getByText("cp-a")).toBeInTheDocument();
    expect(within(nodeList).getByText("worker-b")).toBeInTheDocument();
    expect(screen.queryByText(/node 1|node 2|worker-1/i)).not.toBeInTheDocument();
  });

  it("uses the accessible list when reduced motion is requested", () => {
    render(<ClusterTopology
      nodes={[{ name: "worker-b", ready: true }]}
      selected="worker-b"
      onSelect={vi.fn()}
      webglAvailable
      reducedMotion
    />);

    const nodeList = screen.getByRole("list", { name: /cluster nodes/i });
    expect(nodeList).toBeInTheDocument();
    expect(within(nodeList).getByText("worker-b")).toBeInTheDocument();
  });

  it("shows no topology when the live API has not returned nodes", () => {
    render(<ClusterTopology
      nodes={[]}
      selected={null}
      onSelect={vi.fn()}
      webglAvailable={false}
      reducedMotion
    />);

    expect(screen.getByText(/no live node data/i)).toBeInTheDocument();
  });
});
