import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClusterTopology } from "./ClusterTopology";

vi.mock("./TopologyCanvas", () => ({
  default: () => <div data-testid="mock-topology-canvas" />,
}));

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

  it("supports arrow navigation and wraps across only live nodes", () => {
    const onSelect = vi.fn();
    const nodes = [{ name: "cp-a", ready: true }, { name: "worker-b", ready: true }];
    const { rerender } = render(<ClusterTopology
      nodes={nodes}
      selected="cp-a"
      onSelect={onSelect}
      webglAvailable={false}
      reducedMotion
    />);

    fireEvent.keyDown(screen.getByRole("region", { name: /live cluster topology/i }), { key: "ArrowRight" });
    expect(onSelect).toHaveBeenLastCalledWith("worker-b");
    rerender(<ClusterTopology nodes={nodes} selected="worker-b" onSelect={onSelect} webglAvailable={false} reducedMotion />);
    fireEvent.click(screen.getByRole("button", { name: /next node/i }));
    expect(onSelect).toHaveBeenLastCalledWith("cp-a");
    rerender(<ClusterTopology nodes={nodes} selected="cp-a" onSelect={onSelect} webglAvailable={false} reducedMotion />);
    fireEvent.click(screen.getByRole("button", { name: /previous node/i }));
    expect(onSelect).toHaveBeenLastCalledWith("worker-b");
  });

  it("loads the 3D canvas only when WebGL is available and motion is allowed", async () => {
    const onSelect = vi.fn();
    const { container } = render(<ClusterTopology
      nodes={[{ name: "cp-a", ready: true }]}
      selected="cp-a"
      onSelect={onSelect}
      webglAvailable
      reducedMotion={false}
    />);

    expect(await screen.findByTestId("mock-topology-canvas")).toBeInTheDocument();
    const stage = container.querySelector(".topology-canvas");
    expect(stage).not.toBeNull();
    fireEvent.pointerDown(stage!, { clientX: 120 });
    fireEvent.pointerUp(stage!, { clientX: 20 });
    expect(onSelect).toHaveBeenCalledWith("cp-a");
  });

  it("announces the selected node's readiness as text, not color alone", () => {
    render(<ClusterTopology
      nodes={[{ name: "cp-a", ready: true }]}
      selected="cp-a"
      onSelect={vi.fn()}
      webglAvailable={false}
      reducedMotion
    />);

    expect(screen.getByRole("navigation", { name: /topology navigation/i })).toHaveTextContent("cp-a · Ready");
  });

  it("supports horizontal trackpad navigation in the 3D view", async () => {
    const onSelect = vi.fn();
    const { container } = render(<ClusterTopology
      nodes={[{ name: "cp-a", ready: true }, { name: "worker-b", ready: true }]}
      selected="cp-a"
      onSelect={onSelect}
      webglAvailable
      reducedMotion={false}
    />);
    await screen.findByTestId("mock-topology-canvas");
    const stage = container.querySelector(".topology-canvas");
    fireEvent.wheel(stage!, { deltaX: 64, deltaY: 0 });
    expect(onSelect).toHaveBeenCalledWith("worker-b");
  });
});
