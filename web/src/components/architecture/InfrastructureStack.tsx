import { Fragment } from "react";
import { LANES, NODES } from "@/content/architecture";
import {
  CLUSTER_NOTE, CLUSTER_ROLES, INFRA_NOTE, ROLE_ROWS, ROLE_RULE, STACK, STACK_SOURCES, STACK_UNDOCUMENTED,
} from "@/content/infrastructure";
import "@/styles/infrastructure.css";

/** The services map's lanes that say what the cluster does. "Outside" and "Ways in" are already drawn above them. */
const CAPABILITIES = LANES.filter((lane) => lane.id !== "outside" && lane.id !== "access");

function ClusterBody() {
  return (
    <>
      <ul className="infra-nodes">
        {CLUSTER_ROLES.map((role) => (
          <li key={role.id} className="infra-node" data-role={role.id}>
            <span className="infra-tiles" aria-hidden="true">
              {Array.from({ length: role.count }, (_, index) => <i key={index} />)}
            </span>
            <strong>{role.title} <span>×{role.count}</span></strong>
            <span>{role.line}</span>
          </li>
        ))}
      </ul>
      <p className="infra-note">{CLUSTER_NOTE}</p>
      <ul className="infra-caps" aria-label="What the platform does">
        {CAPABILITIES.map((lane) => (
          <li key={lane.id}>
            <a href={`#lane-${lane.id}`}>
              <strong>{lane.title}</strong>
              <span>{NODES.filter((node) => node.lane === lane.id).map((node) => node.label).join(" · ")}</span>
              <i aria-hidden="true">↓</i>
              <span className="sr-only">Show on the map below</span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

/** From the invited device at the top to the one physical server at the bottom, joined by a single flowing line. */
export function InfrastructureStack() {
  return (
    <>
      <section className="infra-section" aria-labelledby="infra-title">
        <h2 id="infra-title" className="arch-section">Machines and network</h2>
        <div className="infra">
          {STACK.map((layer, index) => (
            <Fragment key={layer.id}>
              {index > 0 && <div className="infra-join" aria-hidden="true" />}
              <section className="infra-layer" data-layer={layer.id} aria-labelledby={`stack-${layer.id}`}>
                <div className="infra-label">
                  <h3 id={`stack-${layer.id}`}>{layer.title}</h3>
                  <p>{layer.kicker}</p>
                </div>
                <div className="infra-body">
                  {layer.id === "cluster" ? <ClusterBody /> : (
                    <ul className={`infra-boxes${layer.id === "outside" ? " is-path" : ""}`} style={{ "--cols": layer.boxes.length } as React.CSSProperties}>
                      {layer.boxes.map((box) => (
                        <li key={box.title}><strong>{box.title}</strong><span>{box.line}</span></li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </Fragment>
          ))}
        </div>
      </section>

      <section className="infra-who" aria-labelledby="who-title">
        <h2 id="who-title" className="arch-section">Who can do what</h2>
        <table className="infra-roles">
          <caption className="sr-only">Each Tailscale group, the Kubernetes role it gets, and where</caption>
          <thead>
            <tr><th scope="col">Group</th><th scope="col">Role</th><th scope="col">Where</th></tr>
          </thead>
          <tbody>
            {ROLE_ROWS.map((row) => (
              <tr key={`${row.group}-${row.role}`}>
                <th scope="row"><code><span className="infra-prefix">group:</span>{row.group}</code></th>
                <td><code>{row.role}</code></td>
                <td>{row.where}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="infra-rule">{ROLE_RULE}</p>
        <p className="ph-checked infra-checked">{INFRA_NOTE}</p>
        <details className="fold">
          <summary>Where each row comes from</summary>
          <ul className="infra-sources">
            {STACK_SOURCES.map((source) => (
              <li key={source.href}><a href={source.href} target="_blank" rel="noopener noreferrer">{source.label} <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span></a></li>
            ))}
          </ul>
          <p className="infra-note">{STACK_UNDOCUMENTED}</p>
        </details>
      </section>
    </>
  );
}
