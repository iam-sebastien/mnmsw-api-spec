import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion, webglAvailable } from "../hooks/useMotion";
import {
  ARCHITECTURE_EDGES,
  ARCHITECTURE_LAYER_COLORS,
  ARCHITECTURE_NODES,
  type ArchitectureNodeId,
} from "./architectureModel";

const ArchitectureCanvas = lazy(() => import("./ArchitectureCanvas"));

function ArchitectureFallback({ message }: { message?: string }) {
  const svgPosition = (id: ArchitectureNodeId) => {
    const node = ARCHITECTURE_NODES.find((item) => item.id === id);
    if (!node) return { x: 0, y: 0 };
    return {
      x: 32 + ((node.position[0] + 4.7) / 9.4) * 836,
      y: node.position[1] > 0 ? 72 : 208,
    };
  };

  return (
    <div className="architecture-fallback">
      <svg viewBox="0 0 900 280" role="img" aria-label="Delivery flow above runtime and access components">
        <defs>
          <marker id="architecture-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0L10 5 0 10Z" fill="#8b9699" />
          </marker>
        </defs>
        {ARCHITECTURE_EDGES.map((edge) => {
          const from = svgPosition(edge.from);
          const to = svgPosition(edge.to);
          const source = ARCHITECTURE_NODES.find((node) => node.id === edge.from);
          const color = source ? ARCHITECTURE_LAYER_COLORS[source.layer] : "#8b9699";
          return <line key={`${edge.from}-${edge.to}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={color} opacity="0.58" markerEnd="url(#architecture-arrow)" />;
        })}
        {ARCHITECTURE_NODES.map((node) => {
          const point = svgPosition(node.id);
          return <circle key={node.id} cx={point.x} cy={point.y} r="8" fill={ARCHITECTURE_LAYER_COLORS[node.layer]} />;
        })}
      </svg>
      <p>{message ?? "3D is unavailable or reduced by device settings. Select a component below to explore the map."}</p>
    </div>
  );
}

export function ArchitectureExplorer() {
  const [selectedId, setSelectedId] = useState<ArchitectureNodeId>("source");
  const [canvasReady, setCanvasReady] = useState(false);
  const visual = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const supportsWebgl = useMemo(() => webglAvailable(), []);
  const selected = ARCHITECTURE_NODES.find((node) => node.id === selectedId) ?? ARCHITECTURE_NODES[0];
  const useCanvas = supportsWebgl && !reducedMotion;

  useEffect(() => {
    if (!useCanvas || canvasReady || !visual.current) return;
    if (typeof IntersectionObserver === "undefined") {
      setCanvasReady(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setCanvasReady(true);
        observer.disconnect();
      }
    }, { rootMargin: "180px" });
    observer.observe(visual.current);
    return () => observer.disconnect();
  }, [canvasReady, useCanvas]);

  return (
    <section className="architecture-explorer" aria-labelledby="architecture-explorer-title">
      <header className="architecture-explorer__header">
        <div>
          <p className="eyebrow">PUBLIC SYSTEM MAP / SOURCE-VERIFIED</p>
          <h2 id="architecture-explorer-title">Trace the platform.</h2>
          <p className="section-lede">
            Architecture reference, not a live resource inventory. Select a component below to highlight it and inspect its role and evidence.
          </p>
        </div>
        <p className="architecture-explorer__privacy">Public view · no node inventory</p>
      </header>

      <div className="architecture-explorer__stage">
        <div ref={visual} className="architecture-explorer__visual" role="group" aria-label="Interactive architecture network">
          {useCanvas && canvasReady ? (
            <Suspense fallback={<ArchitectureFallback message="Loading the interactive map…" />}>
              <ArchitectureCanvas selected={selectedId} onSelect={setSelectedId} />
            </Suspense>
          ) : (
            <ArchitectureFallback message={useCanvas ? "The interactive map loads as you reach it. Select a component below in the meantime." : undefined} />
          )}
          <div className="architecture-explorer__legend" aria-hidden="true">
            <span><i className="architecture-dot architecture-dot--delivery" />Delivery</span>
            <span><i className="architecture-dot architecture-dot--runtime" />Runtime</span>
            <span><i className="architecture-dot architecture-dot--access" />Access &amp; data</span>
          </div>
        </div>

        <article className="architecture-explorer__detail" aria-live="polite" aria-atomic="true">
          <p className="eyebrow">{selected.layer} / COMPONENT</p>
          <h3>{selected.label}</h3>
          <p>{selected.description}</p>
          <div className="architecture-explorer__evidence">
            {selected.evidence.map((item) => {
              const external = item.href.startsWith("https://");
              return (
                <a key={`${selected.id}-${item.href}`} href={item.href} {...(external ? { target: "_blank", rel: "noreferrer" } : {})}>
                  {item.label} <span aria-hidden="true">↗</span>
                </a>
              );
            })}
          </div>
        </article>
      </div>

      <div className="architecture-explorer__components" role="group" aria-label="Explore architecture components">
        {ARCHITECTURE_NODES.map((node) => (
          <button
            key={node.id}
            type="button"
            aria-label={node.label}
            aria-pressed={selectedId === node.id}
            onClick={() => setSelectedId(node.id)}
          >
            <span className="architecture-explorer__component-layer">{node.layer}</span>
            <span>{node.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
