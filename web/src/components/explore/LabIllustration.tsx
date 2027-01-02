import { EXPLORE_STOPS, type ExploreStopId } from "@/content/explore";
import "@/styles/explore.css";

type Point = readonly [number, number];
const point = ([x, y]: Point) => x + "," + y;
const polygon = (...points: Point[]) => points.map(point).join(" ");

/** An isometric cabinet, drawn in the same projection as the floor. */
function Cabinet({ x, y, width, depth, height, lights = 5 }: {
  x: number;
  y: number;
  width: number;
  depth: number;
  height: number;
  lights?: number;
}) {
  const left: Point = [x, y];
  const front: Point = [x + depth, y + depth * .48];
  const right: Point = [x + width + depth, y + (depth - width) * .48];
  const back: Point = [x + width, y - width * .48];
  const up = ([px, py]: Point, amount = height): Point => [px, py - amount];
  const face = (fraction: number, lift: number): Point => [
    x + depth * fraction, y + depth * .48 * fraction - lift,
  ];
  return (
    <g className="lab-cabinet">
      <polygon points={polygon(left, front, up(front), up(left))} fill="url(#lab-front)" stroke="#52616b" />
      <polygon points={polygon(front, right, up(right), up(front))} fill="url(#lab-side)" stroke="#394a55" />
      <polygon points={polygon(up(left), up(back), up(right), up(front))} fill="url(#lab-top)" stroke="#77838a" />
      {Array.from({ length: lights }, (_, i) => {
        const lift = height * (i + 1) / (lights + 1);
        const slot = height / (lights + 1) * .55;
        return (
          <g key={i}>
            <polygon points={polygon(face(.1, lift), face(.9, lift), face(.9, lift + slot), face(.1, lift + slot))}
              fill="#15212c" stroke="#36444c" strokeWidth=".8" />
            <circle cx={face(.19, lift + slot * .55)[0]} cy={face(.19, lift + slot * .55)[1]} r="1.7"
              fill={i % 3 === 0 ? "#dfc38c" : "#82b7ae"} />
            <path d={"M " + point(face(.37, lift + slot * .55)) + " L " + point(face(.78, lift + slot * .55))}
              stroke="#52646b" strokeWidth=".8" />
          </g>
        );
      })}
      <path d={"M " + point(up(front)) + " L " + point(front)} stroke="#a6a39a" opacity=".55" />
    </g>
  );
}

/** A stack of flat modules for the delivery illustration. */
function DeliveryStack() {
  const x = 350;
  const width = 64;
  const depth = 70;
  return <>
    {[229, 211, 193].map((y, index) => {
      const left: Point = [x, y];
      const front: Point = [x + depth, y + depth * .48];
      const right: Point = [x + width + depth, y + (depth - width) * .48];
      const back: Point = [x + width, y - width * .48];
      const up = ([px, py]: Point): Point => [px, py - 12];
      return (
        <g key={y}>
          <polygon points={polygon(left, front, up(front), up(left))} fill="url(#lab-front)" stroke="#627078" />
          <polygon points={polygon(front, right, up(right), up(front))} fill="url(#lab-side)" stroke="#394a55" />
          <polygon points={polygon(up(left), up(back), up(right), up(front))} fill="url(#lab-top)" stroke="#879291" />
          <path d={"M " + point([x + 9, y - 4]) + " L " + point([x + depth - 9, y + depth * .48 - 8])}
            stroke={index === 2 ? "#dfc38c" : "#86aaa6"} strokeWidth="1.5" />
        </g>
      );
    })}
  </>;
}

/** Three columns of different heights represent the telemetry views. */
function SignalColumns() {
  return <>
    {[
      { x: 511, y: 282, height: 92 },
      { x: 489, y: 293, height: 69 },
      { x: 467, y: 304, height: 43 },
    ].map(({ x, y, height }) => {
      const left: Point = [x, y];
      const front: Point = [x + 27, y + 13];
      const right: Point = [x + 44, y + 5];
      const back: Point = [x + 17, y - 8];
      const up = ([px, py]: Point): Point => [px, py - height];
      return (
        <g key={x}>
          <polygon points={polygon(left, front, up(front), up(left))} fill="url(#lab-front)" stroke="#60777b" />
          <polygon points={polygon(front, right, up(right), up(front))} fill="url(#lab-side)" stroke="#394a55" />
          <polygon points={polygon(up(left), up(back), up(right), up(front))} fill="#77948e" stroke="#9ab2a9" />
          <path d={"M " + point([x + 8, y - 4]) + " L " + point([x + 8, y - height + 4])}
            stroke="#86aaa6" strokeWidth="2" />
        </g>
      );
    })}
  </>;
}

/** The curved faces distinguish the storage area from the compute racks. */
function StorageDisks() {
  const cx = 374;
  const rx = 42;
  const ry = 17;
  return <>
    {[344, 328, 312].map((cy) => (
      <g key={cy}>
        <path d={"M " + point([cx - rx, cy]) + " L " + point([cx - rx, cy + 10]) +
          " C " + point([cx - rx, cy + 10 + ry * 1.33]) + " " + point([cx + rx, cy + 10 + ry * 1.33]) +
          " " + point([cx + rx, cy + 10]) + " L " + point([cx + rx, cy]) + " Z"}
          fill="url(#lab-side)" stroke="#617077" />
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="url(#lab-top)" stroke="#879291" />
        <circle cx={cx + 24} cy={cy + 11} r="1.8" fill="#dfc38c" />
      </g>
    ))}
  </>;
}

const POSITIONS: Record<ExploreStopId, { floor: Point; label: Point; end: Point }> = {
  foundation: { floor: [210, 275], label: [36, 91], end: [180, 154] },
  delivery: { floor: [411, 243], label: [426, 46], end: [414, 180] },
  signals: { floor: [516, 305], label: [579, 164], end: [535, 192] },
  recovery: { floor: [374, 361], label: [66, 402], end: [339, 337] },
};

function Station({ id }: { id: ExploreStopId }) {
  switch (id) {
    case "foundation":
      return <>
        <Cabinet x={250} y={227} width={48} depth={52} height={111} />
        <Cabinet x={200} y={251} width={48} depth={52} height={111} />
        <Cabinet x={150} y={275} width={48} depth={52} height={111} />
      </>;
    case "delivery":
      return <DeliveryStack />;
    case "signals":
      return <SignalColumns />;
    case "recovery":
      return <StorageDisks />;
  }
}

export function LabIllustration({ selected = "foundation", onSelect, decorative = false }: {
  selected?: ExploreStopId;
  onSelect?: (id: ExploreStopId) => void;
  decorative?: boolean;
}) {
  return (
    <svg className="lab-illustration" viewBox={decorative ? "60 65 610 395" : "0 0 720 470"}
      role={decorative ? undefined : "group"} aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : "Illustrated lab areas"}>
      <defs>
        <linearGradient id="lab-front" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#53636b" /><stop offset=".48" stopColor="#293840" /><stop offset="1" stopColor="#18242b" />
        </linearGradient>
        <linearGradient id="lab-side" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#263740" /><stop offset="1" stopColor="#111b22" />
        </linearGradient>
        <linearGradient id="lab-top" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#879194" /><stop offset="1" stopColor="#37464f" />
        </linearGradient>
        <linearGradient id="lab-floor" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#25343c" /><stop offset="1" stopColor="#15212c" />
        </linearGradient>
        <pattern id="lab-dots" width="19" height="19" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".9" fill="#91a3a6" opacity=".23" />
        </pattern>
      </defs>
      <rect width="720" height="470" fill="url(#lab-dots)" />
      <path d="M72 284 L384 434 L660 300 L660 313 L384 449 L72 298 Z" fill="#10171c" stroke="#39464d" />
      <path d="M72 284 L348 150 L660 300 L384 434 Z" fill="url(#lab-floor)" stroke="#6b7778" />
      {Array.from({ length: 11 }, (_, i) => {
        const t = (i + 1) / 12;
        return (
          <g key={i} stroke="#748487" strokeWidth=".65" opacity=".28">
            <path d={"M " + point([72 + 276 * t, 284 - 134 * t]) + " L " + point([384 + 276 * t, 434 - 134 * t])} />
            <path d={"M " + point([72 + 312 * t, 284 + 150 * t]) + " L " + point([348 + 312 * t, 150 + 150 * t])} />
          </g>
        );
      })}
      {(["delivery", "foundation", "signals", "recovery"] as const).map((id) => {
        const stop = EXPLORE_STOPS.find((item) => item.id === id)!;
        const { floor, label, end } = POSITIONS[id];
        return (
          <g key={id} className={decorative ? undefined : "lab-station" + (selected === id ? " is-selected" : "")}
            role={decorative ? undefined : "button"} tabIndex={decorative ? undefined : 0}
            aria-label={decorative ? undefined : "Select " + stop.name + " in illustration"}
            aria-pressed={decorative ? undefined : selected === id} onClick={decorative ? undefined : () => onSelect?.(id)}
            onKeyDown={decorative ? undefined : (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onSelect?.(id);
              }
            }}>
            <ellipse className="lab-station__pool" cx={floor[0]} cy={floor[1]} rx="51" ry="15" />
            <Station id={id} />
            {!decorative && <>
              <path className="lab-station__leader" d={"M " + point(end) + " L " + point([label[0] + 8, label[1] + 12])} />
              <circle className="lab-station__pin" cx={end[0]} cy={end[1]} r="3" />
              <text className="lab-station__label" x={label[0]} y={label[1]}>{stop.name}</text>
              <rect className="lab-station__hit" x={label[0] - 5} y={label[1] - 15}
                width={stop.name.length * 8 + 12} height="26" rx="2" />
            </>}
          </g>
        );
      })}
    </svg>
  );
}
