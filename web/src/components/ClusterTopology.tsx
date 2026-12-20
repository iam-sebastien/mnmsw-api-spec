import { lazy, Suspense, useRef, type KeyboardEvent, type PointerEvent, type WheelEvent } from "react";

export interface ClusterNode {
  name: string;
  ready: boolean;
  version?: string | null;
}

interface ClusterTopologyProps {
  nodes: ClusterNode[];
  selected: string | null;
  onSelect: (name: string) => void;
  webglAvailable: boolean;
  reducedMotion: boolean;
}

const TopologyCanvas = lazy(() => import("./TopologyCanvas"));

function NodeList({ nodes, selected, onSelect }: Pick<ClusterTopologyProps, "nodes" | "selected" | "onSelect">) {
  if (nodes.length === 0) return <p className="topology-empty">No live node data is available.</p>;

  return (
    <ul className="topology-list" aria-label="Cluster nodes">
      {nodes.map((node) => (
        <li key={node.name}>
          <button type="button" aria-pressed={selected === node.name} onClick={() => onSelect(node.name)}>
            <span>{node.name}</span>
            <span className={node.ready ? "node-state node-state--ready" : "node-state node-state--not-ready"}>
              {node.ready ? "Ready" : "Not ready"}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function ClusterTopology({ nodes, selected, onSelect, webglAvailable, reducedMotion }: ClusterTopologyProps) {
  const pointerStart = useRef<number | null>(null);
  const selectedIndex = nodes.findIndex((node) => node.name === selected);
  const selectedNode = nodes.find((node) => node.name === selected) ?? null;

  function step(direction: -1 | 1) {
    if (nodes.length === 0) return;
    const current = selectedIndex < 0 ? 0 : selectedIndex;
    const next = (current + direction + nodes.length) % nodes.length;
    onSelect(nodes[next].name);
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    step(event.key === "ArrowLeft" ? -1 : 1);
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (pointerStart.current === null) return;
    const distance = event.clientX - pointerStart.current;
    pointerStart.current = null;
    if (Math.abs(distance) < 40) return;
    step(distance < 0 ? 1 : -1);
  }

  function onWheel(event: WheelEvent<HTMLDivElement>) {
    if (Math.abs(event.deltaX) < 24) return;
    event.preventDefault();
    step(event.deltaX > 0 ? 1 : -1);
  }

  const useCanvas = webglAvailable && !reducedMotion && nodes.length > 0;

  return (
    <section className="cluster-topology" aria-label="Live cluster topology" tabIndex={0} onKeyDown={onKeyDown}>
      {useCanvas ? (
        <div
          className="topology-canvas"
          aria-hidden="true"
          onPointerDown={(event) => { pointerStart.current = event.clientX; }}
          onPointerUp={onPointerUp}
          onPointerCancel={() => { pointerStart.current = null; }}
          onWheel={onWheel}
        >
          <Suspense fallback={<p role="status">Loading live topology…</p>}>
            <TopologyCanvas nodes={nodes} selected={selected} onSelect={onSelect} />
          </Suspense>
        </div>
      ) : (
        <NodeList nodes={nodes} selected={selected} onSelect={onSelect} />
      )}

      {nodes.length > 0 && (
        <nav className="topology-controls" aria-label="Topology navigation">
          {nodes.length > 1 && <button type="button" aria-label="Previous node" onClick={() => step(-1)}>←</button>}
          <span aria-live="polite">
            {selectedNode ? `${selectedNode.name} · ${selectedNode.ready ? "Ready" : "Not ready"}` : "Select a node"}
          </span>
          {nodes.length > 1 && <button type="button" aria-label="Next node" onClick={() => step(1)}>→</button>}
        </nav>
      )}
    </section>
  );
}
