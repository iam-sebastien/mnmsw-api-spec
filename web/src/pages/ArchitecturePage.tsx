import { useCallback, useEffect, useMemo, useState } from "react";
import { ArchitectureMap } from "@/components/architecture/ArchitectureMap";
import { InfrastructureStack } from "@/components/architecture/InfrastructureStack";
import { FlowDetail, NodeDetail } from "@/components/architecture/ArchitecturePanel";
import { healthOf, type NodeHealth } from "@/components/architecture/health";
import { Next, PageHead } from "@/components/page/parts";
import { CHECKED_ON, EDGES, FLOWS, NODES, nodeById } from "@/content/architecture";
import type { usePublicStatus } from "@/hooks/usePublicStatus";
import "@/styles/pages.css";
import "@/styles/architecture.css";

type Selection = { kind: "flow" | "node"; id: string };

const DEFAULT: Selection = { kind: "flow", id: FLOWS[0]!.id };

/** `#argocd` or `#delivery` opens that box or path, so another page can point straight at one. */
function fromHash(): Selection {
  const id = window.location.hash.slice(1);
  if (FLOWS.some((flow) => flow.id === id)) return { kind: "flow", id };
  if (NODES.some((node) => node.id === id)) return { kind: "node", id };
  return DEFAULT;
}

export function ArchitecturePage({ status }: { status: ReturnType<typeof usePublicStatus> }) {
  const [selection, setSelection] = useState<Selection>(fromHash);

  useEffect(() => {
    const onHash = () => setSelection(fromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const choose = useCallback((next: Selection) => {
    setSelection(next);
    window.history.replaceState(null, "", next === DEFAULT ? window.location.pathname : `#${next.id}`);
  }, []);

  const { activeEdges, activeNodes } = useMemo(() => {
    const edges = selection.kind === "flow"
      ? FLOWS.find((flow) => flow.id === selection.id)!.edges.map((id) => EDGES.find((edge) => edge.id === id)!)
      : EDGES.filter((edge) => edge.from === selection.id || edge.to === selection.id);
    const nodes = new Set<string>(selection.kind === "node" ? [selection.id] : []);
    for (const edge of edges) { nodes.add(edge.from); nodes.add(edge.to); }
    return { activeEdges: edges, activeNodes: nodes };
  }, [selection]);

  const health = useMemo(() => Object.fromEntries(
    NODES.map((node) => [node.id, healthOf(node.apps, status.applications)]),
  ) as Record<string, NodeHealth>, [status.applications]);

  const live = status.applications !== undefined;

  return (
    <main className="pf shell arch-page">
      <PageHead title="The whole cluster," em="on one page." />

      <InfrastructureStack />

      <h2 className="arch-section">What runs on it</h2>
      <div className="arch-flows" role="group" aria-label="Follow a path">
        {FLOWS.map((flow) => (
          <button
            key={flow.id} type="button" className="arch-chip"
            aria-pressed={selection.kind === "flow" && selection.id === flow.id}
            onClick={() => choose({ kind: "flow", id: flow.id })}
          >{flow.label}</button>
        ))}
      </div>

      <p className="sr-only" role="status">
        {selection.kind === "node" ? `Showing ${nodeById(selection.id).label}. Its details are in the Details panel after the map.` : ""}
      </p>

      <div className="arch">
        <ArchitectureMap
          selectedId={selection.kind === "node" ? selection.id : null}
          activeNodes={activeNodes}
          activeEdges={activeEdges}
          health={health}
          onSelect={(id) => choose(selection.kind === "node" && selection.id === id ? DEFAULT : { kind: "node", id })}
        />
        <aside className={`arch-panel${selection.kind === "node" ? " is-open" : ""}`} aria-label="Details">
          {selection.kind === "node" && (
            <button type="button" className="arch-close" onClick={() => choose(DEFAULT)}>Close</button>
          )}
          {selection.kind === "flow"
            ? <FlowDetail flow={FLOWS.find((flow) => flow.id === selection.id)!} />
            : <NodeDetail id={selection.id} health={health[selection.id]!} feed={status.status} onSelect={(id) => choose({ kind: "node", id })} />}
        </aside>
      </div>

      <p className="ph-checked">
        Every box and line comes from a file in the public repositories, read on <time dateTime={CHECKED_ON}>{CHECKED_ON}</time>;
        the source of each is in its details. The dots come from the live status feed
        {live ? "" : ", which is not available right now, so none are drawn"}. <a href="/live">See every application in 3D →</a>
      </p>
      <Next href="/environment" label="Explore the environment" />
    </main>
  );
}
