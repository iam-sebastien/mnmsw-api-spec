import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { LANES, NODES, type ArchEdge } from "@/content/architecture";
import { describeHealth, type NodeHealth } from "./health";

interface MapProps {
  selectedId: string | null;
  activeNodes: Set<string> | null;
  activeEdges: ArchEdge[];
  health: Record<string, NodeHealth>;
  onSelect: (id: string) => void;
}

interface Drawn { id: string; d: string }

/** A curve from one box to another: down or up between rows, an arc over the row when they share one. */
function curve(a: DOMRect, b: DOMRect, origin: DOMRect): string {
  const rel = (r: DOMRect) => ({
    left: r.left - origin.left, right: r.right - origin.left, top: r.top - origin.top, bottom: r.bottom - origin.top,
    cx: r.left + r.width / 2 - origin.left, cy: r.top + r.height / 2 - origin.top,
  });
  const from = rel(a);
  const to = rel(b);
  if (Math.abs(from.cy - to.cy) < 24) {
    const right = from.cx < to.cx;
    const x1 = right ? from.right : from.left;
    const x2 = right ? to.left : to.right;
    const lift = Math.min(64, 20 + Math.abs(x2 - x1) / 6);
    return `M${x1},${from.cy} Q${(x1 + x2) / 2},${from.cy - lift} ${x2},${to.cy}`;
  }
  const down = to.cy > from.cy;
  const y1 = down ? from.bottom : from.top;
  const y2 = down ? to.top : to.bottom;
  const mid = (y1 + y2) / 2;
  return `M${from.cx},${y1} C${from.cx},${mid} ${to.cx},${mid} ${to.cx},${y2}`;
}

export function ArchitectureMap({ selectedId, activeNodes, activeEdges, health, onSelect }: MapProps) {
  const container = useRef<HTMLDivElement>(null);
  const boxes = useRef(new Map<string, HTMLButtonElement>());
  const [drawn, setDrawn] = useState<Drawn[]>([]);

  const measure = useCallback(() => {
    const root = container.current;
    if (!root) return;
    const origin = root.getBoundingClientRect();
    setDrawn(activeEdges.flatMap((edge) => {
      const a = boxes.current.get(edge.from);
      const b = boxes.current.get(edge.to);
      return a && b ? [{ id: edge.id, d: curve(a.getBoundingClientRect(), b.getBoundingClientRect(), origin) }] : [];
    }));
  }, [activeEdges]);

  useLayoutEffect(() => {
    measure();
    const root = container.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, [measure]);

  return (
    <div className="arch-map" ref={container} role="group" aria-label="Cluster map">
      <svg className="arch-edges" aria-hidden="true" focusable="false">
        <defs>
          <marker id="arch-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L8,4 L0,8 z" />
          </marker>
        </defs>
        {drawn.map((edge) => <path key={edge.id} d={edge.d} className="arch-edge" markerEnd="url(#arch-arrow)" />)}
      </svg>

      {LANES.map((lane) => (
        <section key={lane.id} className="arch-lane" aria-labelledby={`lane-${lane.id}`}>
          <h2 id={`lane-${lane.id}`}>{lane.title}</h2>
          <ul>
            {NODES.filter((node) => node.lane === lane.id).map((node) => {
              const state = health[node.id]!;
              const on = activeNodes?.has(node.id);
              return (
                <li key={node.id}>
                  <button
                    type="button"
                    ref={(element) => { if (element) boxes.current.set(node.id, element); else boxes.current.delete(node.id); }}
                    className={`arch-node${on ? " is-on" : ""}${activeNodes && !on ? " is-dim" : ""}${selectedId === node.id ? " is-selected" : ""}`}
                    aria-pressed={selectedId === node.id}
                    data-tone={state.tone}
                    onClick={() => onSelect(node.id)}
                  >
                    {node.label}
                    <span className="arch-dot" aria-hidden="true" />
                    {state.tone !== "none" && <span className="sr-only">. {describeHealth(state)}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
