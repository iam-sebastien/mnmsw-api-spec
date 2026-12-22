import { box, cylinder, floorEllipse, onLeftFace, path, points, project, type Point } from "./iso";

/** The drawn objects of the architecture tour. Each is a few isometric boxes, cylinders or panels; colours are in tour.css. */

const join = (...corners: Point[]) => corners.map((corner) => corner.join(",")).join(" ");

export function Box({ x, y, z, w, d, h, className }: { x: number; y: number; z: number; w: number; d: number; h: number; className?: string }) {
  const faces = box(x, y, z, w, d, h);
  return (
    <g className={className}>
      <polygon className="tour-face tour-face--left" points={faces.left} />
      <polygon className="tour-face tour-face--right" points={faces.right} />
      <polygon className="tour-face tour-face--top" points={faces.top} />
    </g>
  );
}

export function Cylinder({ x, y, z, r, h, className }: { x: number; y: number; z: number; r: number; h: number; className?: string }) {
  const { side, top } = cylinder(x, y, z, r, h);
  return (
    <g className={className}>
      <path className="tour-face tour-face--left" d={side} />
      <ellipse className="tour-face tour-face--top" {...top} />
    </g>
  );
}

/** A panel standing upright on the plane y, facing the viewer's lower left. */
function Panel({ x, y, z, w, h, className }: { x: number; y: number; z: number; w: number; h: number; className: string }) {
  return <polygon className={className} points={points([x, y, z], [x + w, y, z], [x + w, y, z + h], [x, y, z + h])} />;
}

export function Laptop({ x, y, z = 0 }: { x: number; y: number; z?: number }) {
  return (
    <g className="tour-laptop">
      <Box x={x} y={y} z={z} w={46} d={30} h={3} />
      <Panel x={x} y={y} z={z + 3} w={46} h={31} className="tour-screen" />
      <path className="tour-screen__line" d={path([x + 8, y, z + 24], [x + 38, y, z + 24])} />
      <path className="tour-screen__line" d={path([x + 8, y, z + 17], [x + 30, y, z + 17])} />
    </g>
  );
}

export function Gate({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <g className="tour-gold">
      <Box x={x + 4} y={y + 2} z={z} w={7} d={7} h={34} />
      <Box x={x + 34} y={y + 2} z={z} w={7} d={7} h={34} />
      <Box x={x} y={y} z={z + 34} w={45} d={11} h={7} />
    </g>
  );
}

export function Pin({ x, y, z }: { x: number; y: number; z: number }) {
  const [bx, by] = project([x, y, z]);
  const [tx, ty] = project([x, y, z + 26]);
  return (
    <g className="tour-pin">
      <ellipse {...floorEllipse(x, y, z, 7)} className="tour-pin__base" />
      <path d={`M${bx},${by} L${tx},${ty}`} />
      <polygon points={`${tx},${ty - 7} ${tx + 6},${ty} ${tx},${ty + 7} ${tx - 6},${ty}`} />
    </g>
  );
}

/** A repository: a flat book with a branch drawn on its cover. */
export function Repo({ x, y, z, tone }: { x: number; y: number; z: number; tone: "gold" | "teal" }) {
  const top = z + 12;
  return (
    <g className={"tour-repo tour-repo--" + tone}>
      <Box x={x} y={y} z={z} w={44} d={32} h={12} />
      <path className="tour-repo__branch" d={path([x + 8, y + 22, top], [x + 36, y + 22, top]) + " " + path([x + 16, y + 22, top], [x + 26, y + 10, top])} />
      {[[x + 8, y + 22], [x + 36, y + 22], [x + 26, y + 10]].map(([cx, cy]) => (
        <ellipse key={cx + "," + cy} className="tour-repo__node" {...floorEllipse(cx, cy, top, 2.6)} />
      ))}
    </g>
  );
}

/** Pull-request checks: a small screen with three ticks. */
export function Checks({ x, y, z }: { x: number; y: number; z: number }) {
  const tick = (row: number) => {
    const a = project([x + 8, y, z + 30 - row * 9]);
    const b = project([x + 12, y, z + 26 - row * 9]);
    const c = project([x + 20, y, z + 35 - row * 9]);
    return <path key={row} className="tour-checks__tick" d={`M${a.join(",")} L${b.join(",")} L${c.join(",")}`} />;
  };
  return (
    <g className="tour-checks">
      <Box x={x} y={y} z={z} w={34} d={14} h={4} />
      <Panel x={x} y={y} z={z + 4} w={34} h={36} className="tour-screen" />
      {[0, 1, 2].map(tick)}
    </g>
  );
}

/** Jenkins: a build box with its short-lived agent pods beside it. */
export function Jenkins({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <g className="tour-jenkins">
      <Box x={x} y={y} z={z} w={40} d={34} h={30} />
      <path className="tour-jenkins__belt" d={path([x + 4, y + 34, z + 9], [x + 36, y + 34, z + 9])} />
      {[0, 1, 2].map((i) => <Box key={i} x={x + 48} y={y + 2 + i * 12} z={z} w={9} d={9} h={9} className="tour-agent" />)}
    </g>
  );
}

/** Nexus: a stack of crates. */
export function Crates({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <g className="tour-crates">
      <Box x={x} y={y} z={z} w={32} d={30} h={13} />
      <Box x={x + 3} y={y + 3} z={z + 13} w={26} d={24} h={12} />
      <Box x={x + 6} y={y + 6} z={z + 25} w={20} d={18} h={11} className="tour-gold" />
    </g>
  );
}

/** Argo CD: a hub with a ring on top. */
export function Hub({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <g className="tour-hub">
      <Cylinder x={x} y={y} z={z} r={17} h={24} />
      <ellipse className="tour-hub__ring" {...floorEllipse(x, y, z + 24, 10)} />
    </g>
  );
}

/** An environment: a flat tile, holding the image when it runs one. */
export function EnvTile({ x, y, z, image }: { x: number; y: number; z: number; image: boolean }) {
  return (
    <g className="tour-env">
      <Box x={x} y={y} z={z} w={44} d={36} h={4} />
      {image
        ? <Box x={x + 15} y={y + 11} z={z + 4} w={14} d={14} h={14} className="tour-gold" />
        : <polygon className="tour-env__empty" points={points([x + 15, y + 11, z + 4], [x + 29, y + 11, z + 4], [x + 29, y + 25, z + 4], [x + 15, y + 25, z + 4])} />}
    </g>
  );
}

/** Kyverno: a low wall with a shield on its face. */
export function Wall({ x, y, z, w }: { x: number; y: number; z: number; w: number }) {
  const at = (u: number, v: number) => onLeftFace(x, y, z, w, 8, 26, u, v);
  const shield = join(at(.42, .95), at(.58, .95), at(.58, .5), at(.5, .08), at(.42, .5));
  return (
    <g className="tour-wall">
      <Box x={x} y={y} z={z} w={w} d={8} h={14} />
      <polygon className="tour-wall__shield" points={shield} />
    </g>
  );
}

/** Vault: a safe with a round door. */
export function Safe({ x, y, z }: { x: number; y: number; z: number }) {
  const [cx, cy] = onLeftFace(x, y, z, 32, 28, 30, .5, .5);
  return (
    <g className="tour-safe">
      <Box x={x} y={y} z={z} w={32} d={28} h={30} />
      <ellipse className="tour-safe__door" cx={cx} cy={cy} rx="9" ry="10" />
      <circle className="tour-safe__dial" cx={cx} cy={cy} r="2.4" />
    </g>
  );
}

/** A sealed secret: an envelope with a wax seal. */
export function Envelope({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <g className="tour-envelope">
      <Box x={x} y={y} z={z} w={28} d={18} h={4} />
      <path className="tour-envelope__flap" d={path([x, y, z + 4], [x + 14, y + 9, z + 4], [x + 28, y, z + 4])} />
      <ellipse className="tour-envelope__seal" {...floorEllipse(x + 14, y + 9, z + 4, 3.4)} />
    </g>
  );
}

/** Keycloak: a pedestal with a key on its face. */
export function KeyStand({ x, y, z }: { x: number; y: number; z: number }) {
  const at = (u: number, v: number) => onLeftFace(x, y, z, 26, 26, 22, u, v);
  const [rx, ry] = at(.3, .55);
  return (
    <g className="tour-key">
      <Box x={x} y={y} z={z} w={26} d={26} h={22} />
      <circle className="tour-key__glyph" cx={rx} cy={ry} r="4" />
      <path className="tour-key__glyph" d={`M${at(.45, .55).join(",")} L${at(.85, .55).join(",")} M${at(.75, .55).join(",")} L${at(.75, .35).join(",")}`} />
    </g>
  );
}

/** The private dashboard: a screen with bars. */
export function Dashboard({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <g className="tour-dashboard">
      <Box x={x + 14} y={y} z={z} w={12} d={10} h={6} />
      <Panel x={x} y={y} z={z + 6} w={40} h={30} className="tour-screen" />
      {[[8, 10], [16, 18], [24, 13], [32, 22]].map(([u, h]) => (
        <path key={u} className="tour-dashboard__bar" d={path([x + u, y, z + 10], [x + u, y, z + 10 + h])} />
      ))}
    </g>
  );
}

/** The operations API: a small box with brackets. */
export function ApiBox({ x, y, z }: { x: number; y: number; z: number }) {
  const at = (u: number, v: number) => onLeftFace(x, y, z, 26, 22, 16, u, v);
  return (
    <g className="tour-api">
      <Box x={x} y={y} z={z} w={26} d={22} h={16} />
      <path className="tour-api__mark" d={`M${at(.36, .8).join(",")} L${at(.24, .5).join(",")} L${at(.36, .2).join(",")} M${at(.64, .8).join(",")} L${at(.76, .5).join(",")} L${at(.64, .2).join(",")}`} />
    </g>
  );
}

/** Prometheus, Loki and Tempo: three columns of different heights. */
export function Columns({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <g className="tour-columns">
      {[34, 26, 18].map((h, i) => <Box key={h} x={x + i * 20} y={y} z={z} w={15} d={15} h={h} className={i === 0 ? "tour-columns__first" : undefined} />)}
    </g>
  );
}

/** The OpenTelemetry Collector: a funnel. */
export function Funnel({ x, y, z }: { x: number; y: number; z: number }) {
  const top = floorEllipse(x, y, z + 22, 13);
  const [px, py] = project([x, y, z + 2]);
  return (
    <g className="tour-funnel">
      <path className="tour-face tour-face--left" d={`M${top.cx - top.rx},${top.cy} L${px},${py} L${top.cx + top.rx},${top.cy} Z`} />
      <ellipse className="tour-face tour-face--top" {...top} />
    </g>
  );
}

/** A SeaweedFS bucket. */
export function Bucket({ x, y, z }: { x: number; y: number; z: number }) {
  const band = cylinder(x, y, z + 8, 12.5, 3);
  return (
    <g className="tour-bucket">
      <Cylinder x={x} y={y} z={z} r={12} h={20} />
      <path className="tour-bucket__band" d={band.side} />
    </g>
  );
}

/** A red cross where a request is refused. */
export function Refusal({ at }: { at: Point }) {
  const [x, y] = at;
  return <path className="tour-refusal" d={`M${x - 7},${y - 7} L${x + 7},${y + 7} M${x + 7},${y - 7} L${x - 7},${y + 7}`} />;
}
