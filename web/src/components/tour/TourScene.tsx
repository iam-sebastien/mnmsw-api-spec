import type { ReactNode } from "react";
import { floorEllipse, onLeftFace, path, points, project } from "./iso";
import {
  AT, BUCKETS, CONTROL_PLANE_X, CONTROL_PLANE_Y, DECK, DECK_TOP, DESKTOP_VIEW, FLOOR, FLOWS, HOST, ISLAND, PLACE, TILE_X, TILE_Y,
  VM, VM_TOP, WALL_WIDTH, WORKER_X, WORKER_Y, compactView, labelBox, viewBox, visibleLabels, type Flow, type SceneLabel,
} from "./layout";
import {
  ApiBox, Box, Bucket, Checks, Columns, Crates, Dashboard, Envelope, EnvTile, Funnel, Gate, Hub, Jenkins, KeyStand, Laptop, Pin,
  Refusal, Repo, Safe, Wall,
} from "./shapes";

/**
 * The picture for the architecture tour: one isometric scene that gains a layer at each step. Everything here is
 * drawn for this site; it is a conceptual picture of the lab, not a map of where each process runs.
 */

function Shown({ when, step, order = 0, children }: { when: number; step: number; order?: number; children: ReactNode }) {
  if (step < when) return null;
  return <g className="tour-in" style={{ animationDelay: `${order * 110}ms` }}>{children}</g>;
}

function Host() {
  const { w, d } = HOST;
  const grid: ReactNode[] = [];
  for (let x = 36; x < w; x += 36) grid.push(<path key={"x" + x} d={path([x, 0, FLOOR], [x, d, FLOOR])} />);
  for (let y = 26; y < d; y += 26) grid.push(<path key={"y" + y} d={path([0, y, FLOOR], [w, y, FLOOR])} />);
  const bays = Array.from({ length: 9 }, (_, i) => {
    const u = .08 + i * .1;
    const at = (du: number, v: number) => onLeftFace(0, 0, 0, w, d, FLOOR, u + du, v);
    return <polygon key={i} className="tour-host__bay" points={[at(0, .3), at(.07, .3), at(.07, .72), at(0, .72)].map((p) => p.join(",")).join(" ")} />;
  });
  return (
    <g className="tour-host">
      <Box x={0} y={0} z={0} w={w} d={d} h={FLOOR} />
      <g className="tour-host__grid">{grid}</g>
      {bays}
      {[0, 1].map((i) => {
        const [cx, cy] = project([w, 30 + i * 14, FLOOR * .5]);
        return <circle key={i} className={"tour-host__led" + (i === 0 ? " is-on" : "")} cx={cx} cy={cy} r="2.2" />;
      })}
    </g>
  );
}

function Pod({ x, y, web = false, step }: { x: number; y: number; web?: boolean; step: number }) {
  return <Box x={x} y={y} z={VM_TOP} w={13} d={13} h={13} className={"tour-pod" + (web && step >= AT.request ? " is-web" : "")} />;
}

function Machine({ x, y, kind, step, children }: { x: number; y: number; kind: "control-plane" | "worker"; step: number; children?: ReactNode }) {
  const at = (u: number, v: number) => onLeftFace(x, y, FLOOR, VM.w, VM.d, VM.h, u, v);
  const line = (v: number) => "M" + at(.2, v).join(",") + " L" + at(.86, v).join(",");
  const band = [at(0, .86), at(1, .86), at(1, .96), at(0, .96)].map((p) => p.join(",")).join(" ");
  const [ax, ay] = at(.88, .2);
  return (
    <g className={"tour-vm" + (step >= AT.cluster ? " is-" + kind : "")}>
      <Box x={x} y={y} z={FLOOR} w={VM.w} d={VM.d} h={VM.h} />
      <polygon className="tour-vm__band" points={band} />
      {[.28, .46, .64].map((v) => <path key={v} className="tour-vm__slot" d={line(v)} />)}
      <circle className="tour-vm__led" cx={at(.1, .46)[0]} cy={at(.1, .46)[1]} r="1.8" />
      {step >= AT.signals && <circle className="tour-vm__alloy tour-in" cx={ax} cy={ay} r="3.4" />}
      {children}
    </g>
  );
}

function Cluster({ step }: { step: number }) {
  return (
    <>
      <Shown when={AT.cluster} step={step} order={3}>
        <path className="tour-cluster" d={path([12, 22, FLOOR], [342, 22, FLOOR], [342, 254, FLOOR], [12, 254, FLOOR], [12, 22, FLOOR])} />
      </Shown>
      {CONTROL_PLANE_X.map((x, i) => (
        <Shown key={x} when={0} step={step} order={i + 1}>
          <Machine x={x} y={CONTROL_PLANE_Y} kind="control-plane" step={step} />
        </Shown>
      ))}
      {WORKER_X.map((x, i) => (
        <Shown key={x} when={0} step={step} order={i + 4}>
          <Machine x={x} y={WORKER_Y} kind="worker" step={step}>
            {step >= AT.cluster && <g className="tour-in" style={{ animationDelay: `${300 + i * 90}ms` }}>
              <Pod x={x + 5} y={WORKER_Y + 5} step={step} />
              <Pod x={x + 25} y={WORKER_Y + 24} web={i === 0} step={step} />
            </g>}
          </Machine>
        </Shown>
      ))}
      <Shown when={AT.cluster} step={step} order={2}>
        <Box x={22} y={202} z={FLOOR} w={300} d={14} h={6} className="tour-longhorn" />
        {WORKER_X.map((x) => <ellipse key={x} className="tour-longhorn__disk" {...floorEllipse(x + 22, 209, FLOOR + 6, 6)} />)}
        <path className="tour-longhorn__copies" d={path([52, 209, FLOOR + 10], [132, 209, FLOOR + 10]) + " " + path([212, 209, FLOOR + 10], [292, 209, FLOOR + 10])} />
      </Shown>
    </>
  );
}

function Deck() {
  const { x, y, w, d, z, h } = DECK;
  const grid: ReactNode[] = [];
  for (let gx = x + 38; gx < x + w; gx += 38) grid.push(<path key={"x" + gx} d={path([gx, y, DECK_TOP], [gx, y + d, DECK_TOP])} />);
  for (let gy = y + 30; gy < y + d; gy += 30) grid.push(<path key={"y" + gy} d={path([x, gy, DECK_TOP], [x + w, gy, DECK_TOP])} />);
  return (
    <g className="tour-deck">
      {[280, 342].map((cx) => <path key={cx} className="tour-deck__post" d={path([cx, y + d, z], [cx, 22, FLOOR])} />)}
      <Box x={x} y={y} z={z} w={w} d={d} h={h} />
      <g className="tour-deck__grid">{grid}</g>
    </g>
  );
}

/** The platform layer and what each step adds to it, drawn back to front. */
function Platform({ step }: { step: number }) {
  const T = DECK_TOP;
  const on = (key: keyof typeof PLACE) => ({ x: PLACE[key][0], y: PLACE[key][1], z: T });
  return (
    <Shown when={AT.change} step={step}>
      <Deck />
      <Shown when={AT.change} step={step} order={2}><Jenkins {...on("jenkins")} /></Shown>
      <Shown when={AT.change} step={step} order={3}><Crates {...on("nexus")} /></Shown>
      <Shown when={AT.promotion} step={step} order={1}><Hub {...on("argo")} /></Shown>
      <Shown when={AT.guardRails} step={step} order={3}>
        <Box {...on("unsigned")} w={12} d={12} h={12} className="tour-unsigned" />
      </Shown>
      <Shown when={AT.guardRails} step={step} order={2}><Safe {...on("vault")} /><Envelope {...on("envelope")} /></Shown>
      <Shown when={AT.guardRails} step={step} order={1}><Wall {...on("wall")} w={WALL_WIDTH} /></Shown>
      {TILE_X.map((x, i) => (
        <Shown key={x} when={AT.promotion} step={step} order={i + 2}><EnvTile x={x} y={TILE_Y} z={T} image={i < 2} /></Shown>
      ))}
      <Shown when={AT.access} step={step} order={0}><KeyStand {...on("keycloak")} /></Shown>
      <Shown when={AT.access} step={step} order={1}><Dashboard {...on("dashboard")} /></Shown>
      <Shown when={AT.access} step={step} order={2}><ApiBox {...on("api")} /></Shown>
      <Shown when={AT.signals} step={step} order={1}><Columns {...on("columns")} /></Shown>
      <Shown when={AT.signals} step={step} order={2}><Funnel {...on("funnel")} /></Shown>
      {BUCKETS.map(([x, y], i) => (
        <Shown key={x} when={AT.backups} step={step} order={i + 1}><Bucket x={x} y={y} z={T} /></Shown>
      ))}
    </Shown>
  );
}

function GitHub({ step }: { step: number }) {
  const { x, y, w, d, h } = ISLAND;
  return (
    <Shown when={AT.change} step={step}>
      <Box x={x} y={y} z={0} w={w} d={d} h={h} className="tour-island" />
      <Shown when={AT.change} step={step} order={1}><Checks x={PLACE.checks[0]} y={PLACE.checks[1]} z={h} /></Shown>
      <Shown when={AT.change} step={step} order={1}><Repo x={PLACE.source[0]} y={PLACE.source[1]} z={h} tone="gold" /></Shown>
      <Shown when={AT.promotion} step={step} order={1}><Repo x={PLACE.gitops[0]} y={PLACE.gitops[1]} z={h} tone="teal" /></Shown>
    </Shown>
  );
}

function Request({ step }: { step: number }) {
  return (
    <>
      <Shown when={AT.request} step={step} order={1}><Gate x={2} y={232} z={FLOOR} /></Shown>
      <Shown when={AT.request} step={step} order={0}><Pin x={28} y={262} z={FLOOR} /></Shown>
      <Shown when={AT.request} step={step} order={0}><Laptop x={10} y={350} /></Shown>
      <Shown when={AT.request} step={step} order={3}><Laptop x={-150} y={30} /></Shown>
    </>
  );
}

function FlowLines({ flow, play, past }: { flow: Flow; play: boolean; past: boolean }) {
  return (
    <g className={"tour-flow " + flow.className + (past ? " is-past" : "")}>
      {flow.routes.map((route, i) => {
        const d = path(...route);
        return (
          <g key={i}>
            <path className="tour-flow__line" d={d} />
            {play && <path className="tour-flow__packet" d={d} pathLength={100} />}
          </g>
        );
      })}
    </g>
  );
}

function Label({ label, number, fresh, scale }: { label: SceneLabel; number: number; fresh: boolean; scale: number }) {
  const [ax, ay] = project(label.anchor);
  const { left, top, width, height } = labelBox(label);
  const [x, y] = label.at;
  const [mx, my] = project(label.marker ?? label.anchor);
  return (
    <g className={"tour-label" + (fresh ? " is-new" : "")}>
      <path className="tour-label__leader" d={`M${ax},${ay} L${x},${y}`} />
      <circle className="tour-label__dot" cx={ax} cy={ay} r="3" />
      <g className="tour-label__pill">
        <rect x={left} y={top} width={width} height={height} rx="15" />
        <text x={left + 14} y={y + 5}>{label.text}</text>
      </g>
      <g className="tour-label__marker" style={{ fontSize: `${Math.round(29 * scale)}px` }}>
        <circle cx={mx} cy={my} r={Math.round(27 * scale)} />
        <text x={mx} y={my + Math.round(10 * scale)} textAnchor="middle">{number}</text>
      </g>
    </g>
  );
}

export function TourScene({ step, run, reduced, compact, alt }: { step: number; run: number; reduced: boolean; compact: boolean; alt: string }) {
  const labels = visibleLabels(step);
  const view = compact ? compactView(step) : DESKTOP_VIEW;
  const flows = FLOWS.filter((flow) => step >= flow.from);
  const current = flows.filter((flow) => flow.from === step);
  return (
    <svg className={"tour-scene" + (reduced ? " is-reduced" : "")} viewBox={viewBox(view)} role="img" aria-label={alt}>
      <Shown when={AT.backups} step={step} order={4}>
        <polygon className="tour-boundary" points={points([-16, -16, 0], [HOST.w + 16, -16, 0], [HOST.w + 16, HOST.d + 16, 0], [-16, HOST.d + 16, 0])} />
      </Shown>
      <GitHub step={step} />
      <Host />
      <Cluster step={step} />
      <Request step={step} />
      <Platform step={step} />
      {flows.filter((flow) => flow.from !== step).map((flow) => <FlowLines key={flow.id} flow={flow} play={false} past />)}
      {current.length > 0 && (
        <g key={run} className="tour-in" style={{ animationDelay: "350ms" }}>
          {current.map((flow) => <FlowLines key={flow.id} flow={flow} play={flow.packet && !reduced} past={false} />)}
        </g>
      )}
      <Shown when={AT.guardRails} step={step} order={4}><Refusal at={project([346, -110, DECK_TOP + 22])} /></Shown>
      {labels.map((label, index) => (
        <Shown key={label.id} when={label.from} step={step} order={index}>
          <Label label={label} number={index + 1} fresh={label.from === step} scale={compact ? view.width / 760 : 1} />
        </Shown>
      ))}
    </svg>
  );
}
