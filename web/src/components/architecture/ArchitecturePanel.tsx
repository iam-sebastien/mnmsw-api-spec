import type { PublicStatus } from "@/api/status";
import { EDGES, SERVICE_CARDS, nodeById, type ArchFlow } from "@/content/architecture";
import type { NodeHealth } from "./health";

const SERVICE_IDS: readonly string[] = SERVICE_CARDS.map((card) => card.id);

export function FlowDetail({ flow }: { flow: ArchFlow }) {
  const steps = flow.edges.map((id) => EDGES.find((edge) => edge.id === id)!);
  return (
    <>
      <h2>{flow.label}</h2>
      <p>{flow.blurb}</p>
      <ol className="arch-steps">
        {steps.map((edge) => (
          <li key={edge.id}>
            <span>{nodeById(edge.from).label} → {nodeById(edge.to).label}</span>
            <i>{edge.label}</i>
          </li>
        ))}
      </ol>
      <p className="arch-hint">Pick any box for what it does and what it connects to.</p>
    </>
  );
}

export function NodeDetail({ id, health, feed, onSelect }: {
  id: string; health: NodeHealth; feed: PublicStatus["status"]; onSelect: (id: string) => void;
}) {
  const node = nodeById(id);
  const incoming = EDGES.filter((edge) => edge.to === id);
  const outgoing = EDGES.filter((edge) => edge.from === id);
  return (
    <>
      <h2>{node.label}</h2>
      <p>{node.what}</p>
      {node.scope && <p className="arch-scope"><b>Scope</b> {node.scope}</p>}
      {node.apps && (
        <p className="arch-live">
          {health.apps.length > 0
            ? health.apps.map((app) => `${app.name}: ${app.sync}, ${app.health}`).join(" · ")
            : feed === "unavailable" ? "Live state is not available right now." : "Not in the live list."}
        </p>
      )}
      {outgoing.length > 0 && (
        <>
          <h3>Sends to</h3>
          <ul className="arch-links">
            {outgoing.map((edge) => (
              <li key={edge.id}><button type="button" onClick={() => onSelect(edge.to)}>{nodeById(edge.to).label}</button> <i>{edge.label}</i></li>
            ))}
          </ul>
        </>
      )}
      {incoming.length > 0 && (
        <>
          <h3>Receives from</h3>
          <ul className="arch-links">
            {incoming.map((edge) => (
              <li key={edge.id}><button type="button" onClick={() => onSelect(edge.from)}>{nodeById(edge.from).label}</button> <i>{edge.label}</i></li>
            ))}
          </ul>
        </>
      )}
      <p className="arch-sources">
        {node.evidence.map((item) => <a key={item.href} href={item.href} rel="noreferrer">{item.label} <span aria-hidden="true">↗</span></a>)}
        {node.follow && <a href={node.follow.href}>{node.follow.label} →</a>}
        {SERVICE_IDS.includes(id) && <a href="/environment">Look inside the live one →</a>}
      </p>
    </>
  );
}
