import type { Point, World } from "./iso";

/**
 * Where everything in the tour's picture sits, in world units (see iso.ts), with the labels and moving lines for
 * each step. The picture is conceptual: the platform layer is lifted above the cluster so it can be seen, although
 * it runs on the same seven machines.
 */

/** Step indexes, in the order of TOUR_STEPS (content/tour.ts); a test keeps the two in line. */
export const AT = { machine: 0, cluster: 1, request: 2, change: 3, promotion: 4, guardRails: 5, access: 6, signals: 7, backups: 8, whole: 9 } as const;

export const FLOOR = 24;
export const VM = { w: 44, d: 44, h: 58 };
export const VM_TOP = FLOOR + VM.h;
export const CONTROL_PLANE_X = [50, 130, 210];
export const CONTROL_PLANE_Y = 40;
export const WORKER_X = [30, 110, 190, 270];
export const WORKER_Y = 150;
export const HOST = { w: 360, d: 260 };

/** The platform layer: what runs on the cluster. */
export const DECK = { x: 70, y: -170, w: 380, d: 180, z: 160, h: 10 };
export const DECK_TOP = DECK.z + DECK.h;
/** GitHub, outside the lab. */
export const ISLAND = { x: -385, y: -115, w: 160, d: 120, h: 10 };

export const PLACE = {
  source: [-372, -48], checks: [-300, -100], gitops: [-282, -48],
  jenkins: [90, -160], nexus: [165, -158], argo: [250, -140], unsigned: [340, -150], vault: [395, -162], envelope: [397, -122],
  wall: [198, -112], keycloak: [85, -40], dashboard: [125, -30], api: [178, -32], columns: [228, -36], funnel: [312, -24],
} satisfies Record<string, [number, number]>;
export const WALL_WIDTH = 188;
export const TILE_X = [205, 270, 335];
export const TILE_Y = -96;
export const BUCKETS: [number, number][] = [[365, -24], [402, -24]];

const vmCentres: World[] = [
  ...CONTROL_PLANE_X.map((x): World => [x + VM.w / 2, CONTROL_PLANE_Y + VM.d / 2, VM_TOP]),
  ...WORKER_X.map((x): World => [x + VM.w / 2, WORKER_Y + VM.d / 2, VM_TOP]),
];

export interface Flow {
  id: string;
  /** The step that introduces it: it moves on that step and stays, quieter, afterwards. */
  from: number;
  className: string;
  routes: World[][];
  packet: boolean;
}

export const FLOWS: Flow[] = [
  { id: "admin", from: AT.request, className: "tour-flow--admin", packet: false, routes: [[[-104, 30, 26], [72, CONTROL_PLANE_Y + 22, VM_TOP + 6]]] },
  { id: "request", from: AT.request, className: "tour-flow--request", packet: true,
    routes: [[[33, 350, 30], [28, 262, FLOOR + 30], [24, 238, FLOOR + 22], [66, 178, VM_TOP + 14]]] },
  { id: "change", from: AT.change, className: "tour-flow--request", packet: true,
    routes: [[[-350, -32, 24], [-283, -100, 54], [110, -143, 200], [181, -143, 206]]] },
  { id: "promotion", from: AT.promotion, className: "tour-flow--request", packet: true,
    routes: [[[110, -150, 200], [-260, -32, 24], [250, -140, 194], [227, -78, 188], [292, -78, 188]]] },
  { id: "sign-in", from: AT.access, className: "tour-flow--admin", packet: true,
    routes: [[[-127, 45, 30], [98, -27, 192], [145, -30, 206], [191, -21, 186], [152, 62, VM_TOP]]] },
  { id: "logs", from: AT.signals, className: "tour-flow--signal", packet: true, routes: vmCentres.map((centre) => [centre, [255, -28, DECK_TOP]]) },
  { id: "collector", from: AT.signals, className: "tour-flow--signal", packet: false,
    routes: [[[312, -24, 192], [235, -28, 204]], [[312, -24, 192], [255, -28, 196]], [[312, -24, 192], [275, -28, 188]]] },
  { id: "volumes", from: AT.backups, className: "tour-flow--backup", packet: true, routes: [[[322, 209, FLOOR + 6], [365, -24, DECK_TOP + 20]]] },
  { id: "objects", from: AT.backups, className: "tour-flow--backup", packet: true, routes: [[[232, 62, VM_TOP], [402, -24, DECK_TOP + 20]]] },
];

/** Whether a step starts something moving, so the tour can offer to replay it. */
export const stepMoves = (step: number) => FLOWS.some((flow) => flow.from === step && flow.packet);

export interface SceneLabel {
  id: string;
  from: number;
  /** First step that no longer shows it. */
  to?: number;
  anchor: World;
  /** Where the label box starts (side "right") or ends (side "left"), in SVG units. */
  at: Point;
  side: "left" | "right";
  text: string;
  /** Where the numbered marker goes on phones, when the anchor would crowd another marker. */
  marker?: World;
}

const RIGHT = 690;
const LEFT = -46;
const FAR = 790;
const only = (step: number) => ({ from: step, to: step + 1 });

export const SCENE_LABELS: SceneLabel[] = [
  { id: "vms", from: 0, to: 1, anchor: [232, 62, VM_TOP], at: [RIGHT, 112], side: "right", text: "Seven virtual machines" },
  { id: "control-plane", from: 1, to: 3, anchor: [232, 62, VM_TOP], at: [RIGHT, 112], side: "right", text: "Control plane: 3 nodes" },
  { id: "cluster", from: 1, to: 3, anchor: [342, 60, FLOOR], at: [RIGHT, 196], side: "right", text: "Kubernetes cluster", marker: [342, 22, FLOOR] },
  { id: "workers", from: 1, to: 3, anchor: [314, 172, 50], at: [RIGHT, 270], side: "right", text: "Workers: 4 nodes", marker: [314, 172, 74] },
  { id: "longhorn", from: 1, to: 3, anchor: [322, 209, 30], at: [RIGHT, 336], side: "right", text: "Longhorn volumes" },
  { id: "host", from: 0, to: 3, anchor: [360, 200, 8], at: [RIGHT, 408], side: "right", text: "Proxmox host", marker: [360, 140, 8] },
  { id: "tailscale", from: 2, to: 3, anchor: [-127, 45, 20], at: [LEFT, 46], side: "left", text: "Tailscale: admin on the tailnet" },
  { id: "web-pod", from: 2, to: 3, anchor: [61, 180, VM_TOP + 14], at: [LEFT, 112], side: "left", text: "Web pod: non-root, read-only" },
  { id: "traefik", from: 2, to: 3, anchor: [24, 237, FLOOR + 40], at: [LEFT, 172], side: "left", text: "Traefik ingress", marker: [24, 237, 95] },
  { id: "metallb", from: 2, to: 3, anchor: [28, 262, FLOOR + 26], at: [LEFT, 228], side: "left", text: "MetalLB address", marker: [28, 262, 6] },
  { id: "browser", from: 2, to: 3, anchor: [10, 350, 16], at: [LEFT, 300], side: "left", text: "Browser on the lab network" },

  { id: "github", ...only(AT.change), anchor: [-305, -55, 10], at: [-70, -160], side: "left", text: "GitHub: code and checks" },
  { id: "jenkins", ...only(AT.change), anchor: [110, -143, 200], at: [620, -165], side: "right", text: "Jenkins: one build per merge" },
  { id: "nexus", ...only(AT.change), anchor: [181, -143, 206], at: [FAR, -110], side: "right", text: "Nexus image registry" },
  { id: "platform", ...only(AT.change), anchor: [342, 16, 92], at: [FAR, 200], side: "right", text: "Runs on the cluster" },

  { id: "gitops", ...only(AT.promotion), anchor: [-260, -32, 22], at: [-70, -30], side: "left", text: "GitOps repository" },
  { id: "argo", ...only(AT.promotion), anchor: [250, -140, 194], at: [FAR, -110], side: "right", text: "Argo CD applies Git" },
  { id: "environments", ...only(AT.promotion), anchor: [292, -78, 174], at: [FAR, 200], side: "right", text: "dev · staging · prod" },

  { id: "kyverno", ...only(AT.guardRails), anchor: [292, -104, 184], at: [FAR, -110], side: "right", text: "Kyverno checks signatures" },
  { id: "unsigned", ...only(AT.guardRails), anchor: [346, -144, 182], at: [FAR, -40], side: "right", text: "Unsigned image: refused" },
  { id: "secrets", ...only(AT.guardRails), anchor: [411, -113, 174], at: [FAR, 200], side: "right", text: "Sealed Secrets and Vault" },

  { id: "keycloak", ...only(AT.access), anchor: [98, -27, 192], at: [430, -150], side: "left", text: "Keycloak sign-in", marker: [98, -27, 226] },
  { id: "dashboard", ...only(AT.access), anchor: [145, -30, 206], at: [560, -165], side: "right", text: "Private dashboard, tailnet only" },
  { id: "ops-api", ...only(AT.access), anchor: [191, -21, 186], at: [FAR, 200], side: "right", text: "Ops API: reads nodes only", marker: [191, -21, 150] },

  { id: "alloy", ...only(AT.signals), anchor: [309, 194, 36], at: [FAR, 330], side: "right", text: "Alloy on every node", marker: [309, 194, 58] },
  { id: "stores", ...only(AT.signals), anchor: [235, -28, 204], at: [470, -150], side: "left", text: "Prometheus, Loki and Tempo" },
  { id: "collector", ...only(AT.signals), anchor: [312, -24, 192], at: [FAR, 200], side: "right", text: "OpenTelemetry Collector" },

  { id: "buckets", ...only(AT.backups), anchor: [402, -24, DECK_TOP + 20], at: [FAR, 200], side: "right", text: "Two SeaweedFS buckets" },
  { id: "objects", ...only(AT.backups), anchor: [317, 19, 136], at: [FAR, 270], side: "right", text: "Velero: Kubernetes objects" },
  { id: "volumes", ...only(AT.backups), anchor: [344, 93, 110], at: [FAR, 340], side: "right", text: "Volume backups, nightly" },
  { id: "one-host", ...only(AT.backups), anchor: [374, 130, 0], at: [FAR, 410], side: "right", text: "All on one host" },

  { id: "whole-admin", from: AT.whole, anchor: [-127, 45, 20], at: [LEFT, 46], side: "left", text: "Admin via Tailscale" },
  { id: "whole-github", from: AT.whole, anchor: [-305, -55, 10], at: [-70, -160], side: "left", text: "GitHub" },
  { id: "whole-request", from: AT.whole, anchor: [24, 237, FLOOR + 40], at: [LEFT, 172], side: "left", text: "Requests via Traefik", marker: [24, 237, 95] },
  { id: "whole-delivery", from: AT.whole, anchor: [110, -143, 200], at: [560, -165], side: "right", text: "Delivery: Jenkins, Nexus, Argo CD" },
  { id: "whole-controls", from: AT.whole, anchor: [292, -104, 184], at: [FAR, -110], side: "right", text: "Controls: Kyverno, Vault" },
  { id: "whole-signals", from: AT.whole, anchor: [235, -28, 204], at: [FAR, 200], side: "right", text: "Signals and backups" },
  { id: "whole-cluster", from: AT.whole, anchor: [342, 60, FLOOR], at: [FAR, 280], side: "right", text: "Kubernetes on seven VMs" },
  { id: "whole-host", from: AT.whole, anchor: [360, 200, 8], at: [FAR, 360], side: "right", text: "One physical host", marker: [360, 140, 8] },
];

export function visibleLabels(step: number): SceneLabel[] {
  return SCENE_LABELS.filter((label) => step >= label.from && (label.to === undefined || step < label.to));
}

/** Rough text width for the label boxes; the labels are short and set in the site's sans-serif. */
export const labelWidth = (text: string) => Math.round(text.length * 8.1 + 28);

/** The label's box in SVG units, for layout checks. */
export function labelBox(label: SceneLabel) {
  const width = labelWidth(label.text);
  const [x, y] = label.at;
  return { left: label.side === "right" ? x : x - width, top: y - 15, width, height: 30 };
}

/** One frame for every step on wider screens, so the controls under the picture stay put. */
export const DESKTOP_VIEW = { x: -336, y: -190, width: 1376, height: 640 };

/** On phones each step frames what it is about; every frame has the same shape, so the picture keeps its height. */
const COMPACT_SHAPE = 440 / 760;
const COMPACT_FRAMES: [number, number, number][] = [
  [-48, 0, 760], [-48, 0, 760], [-48, 0, 760],
  [-80, -170, 800], [40, -190, 800], [500, -150, 520], [80, -150, 580], [120, -40, 660], [40, 10, 780], [-80, -175, 1100],
];

export function compactView(step: number) {
  const [x, y, width] = COMPACT_FRAMES[step] ?? COMPACT_FRAMES[0];
  return { x, y, width, height: Math.round(width * COMPACT_SHAPE) };
}

export const viewBox = (view: { x: number; y: number; width: number; height: number }) => `${view.x} ${view.y} ${view.width} ${view.height}`;
