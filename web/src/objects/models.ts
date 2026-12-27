import * as THREE from "three";
import type { ObjectFacts } from "./facts";

/**
 * The six small objects, one for each page of evidence, built from nothing but three's own primitives (no model file is loaded).
 * They share one palette (champagne brass, pale steel, graphite, a muted red) and one set of lights, so they read as a set. Each is
 * built from the numbers its row prints, and the parts that stand for a counted thing carry `userData.part`, so a test can count them.
 */

const BRASS = 0xd0ab72;
const STEEL = 0x84a0af;
const GRAPHITE = 0x283643;
const IVORY = 0xdcd5c4;
const RED = 0xc98787;

const phong = (color: number, shininess = 75) => new THREE.MeshPhongMaterial({ color, shininess, specular: 0x758692 });

/** The materials, made once for the set and released with it. */
export function createMaterials() {
  return {
    brass: phong(BRASS),
    steel: phong(STEEL),
    graphite: phong(GRAPHITE, 40),
    ivory: phong(IVORY, 30),
    red: phong(RED, 50),
    wire: new THREE.LineBasicMaterial({ color: BRASS, transparent: true, opacity: 0.85 }),
  };
}
export type Materials = ReturnType<typeof createMaterials>;

function part(group: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0, tag?: string) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  if (tag) mesh.userData.part = tag;
  group.add(mesh);
  return mesh;
}

const cylinder = (top: number, bottom: number, height: number, sides = 48) => new THREE.CylinderGeometry(top, bottom, height, sides);

/** A cylinder lying with its axis toward the viewer: a disc seen face on. */
function disc(group: THREE.Object3D, radius: number, depth: number, z: number, material: THREE.Material, x = 0, y = 0, tag?: string) {
  const mesh = part(group, cylinder(radius, radius, depth, 72), material, x, y, z, tag);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

function torus(group: THREE.Object3D, radius: number, tube: number, z: number, material: THREE.Material, x = 0, y = 0) {
  return part(group, new THREE.TorusGeometry(radius, tube, 12, 80), material, x, y, z);
}

/** A bar of the given length, pivoting at one end, pointing along `angle` (0 is straight up, clockwise). */
function hand(group: THREE.Object3D, length: number, width: number, angle: number, z: number, material: THREE.Material) {
  const pivot = new THREE.Group();
  pivot.position.z = z;
  pivot.rotation.z = -angle;
  part(pivot, new THREE.BoxGeometry(width, length, 0.02), material, 0, length / 2 - 0.05);
  group.add(pivot);
  return pivot;
}

/** A ship's wheel: a ring with a spoke and a knob for each node, brass for a control plane and steel for a worker. */
function wheel(m: Materials, facts: Extract<ObjectFacts, { kind: "wheel" }>) {
  const g = new THREE.Group();
  const nodes = facts.controlPlanes + facts.workers;
  torus(g, 0.74, 0.09, 0, m.steel);
  disc(g, 0.24, 0.2, 0, m.steel);
  disc(g, 0.14, 0.06, 0.11, m.brass);
  for (let index = 0; index < nodes; index += 1) {
    const angle = (index / nodes) * Math.PI * 2 + Math.PI / 2;
    const control = index < facts.controlPlanes;
    const spoke = part(g, new THREE.BoxGeometry(0.06, 0.74, 0.06), m.steel, Math.cos(angle) * 0.37, Math.sin(angle) * 0.37);
    spoke.rotation.z = angle - Math.PI / 2;
    part(g, new THREE.SphereGeometry(0.13, 24, 16), control ? m.brass : m.steel, Math.cos(angle) * 0.96, Math.sin(angle) * 0.96, 0, control ? "control-plane" : "worker");
    const stem = part(g, cylinder(0.06, 0.06, 0.2, 12), m.graphite, Math.cos(angle) * 0.82, Math.sin(angle) * 0.82);
    stem.rotation.z = angle - Math.PI / 2;
  }
  return g;
}

/** A stopwatch set to the run's own time, with a crown on top. */
function stopwatch(m: Materials, facts: Extract<ObjectFacts, { kind: "stopwatch" }>) {
  const g = new THREE.Group();
  disc(g, 0.84, 0.3, 0, m.steel);
  disc(g, 0.74, 0.04, 0.16, m.ivory);
  torus(g, 0.79, 0.05, 0.16, m.brass);
  for (let tick = 0; tick < 12; tick += 1) {
    const angle = (tick / 12) * Math.PI * 2;
    const mark = part(g, new THREE.BoxGeometry(tick % 3 === 0 ? 0.045 : 0.025, tick % 3 === 0 ? 0.13 : 0.08, 0.015), m.graphite, Math.sin(angle) * 0.62, Math.cos(angle) * 0.62, 0.19);
    mark.rotation.z = -angle;
  }
  const minuteAngle = (facts.minutes / 60) * Math.PI * 2;
  const hourAngle = (((facts.hours % 12) + facts.minutes / 60) / 12) * Math.PI * 2;
  const minute = hand(g, 0.58, 0.035, minuteAngle, 0.21, m.graphite);
  const hour = hand(g, 0.38, 0.05, hourAngle, 0.225, m.graphite);
  minute.userData.part = "minute-hand";
  hour.userData.part = "hour-hand";
  minute.userData.angle = minuteAngle;
  hour.userData.angle = hourAngle;
  disc(g, 0.055, 0.06, 0.25, m.brass);
  part(g, cylinder(0.11, 0.11, 0.2, 24), m.brass, 0, 0.96);
  part(g, cylinder(0.07, 0.07, 0.16, 24), m.steel, 0, 1.12);
  for (let rib = 0; rib < 3; rib += 1) part(g, new THREE.TorusGeometry(0.115, 0.012, 6, 24), m.steel, 0, 0.9 + rib * 0.05).rotation.x = Math.PI / 2;
  return g;
}

/** A plate with a lock for each request sent, brass where it was let through and red where it was refused. */
function gate(m: Materials, facts: Extract<ObjectFacts, { kind: "gate" }>) {
  const g = new THREE.Group();
  const columns = facts.total <= 4 ? 2 : Math.ceil(Math.sqrt(facts.total));
  const rows = Math.ceil(facts.total / columns);
  const pitch = 0.62;
  const width = columns * pitch + 0.3;
  const height = rows * pitch + 0.3;
  part(g, new THREE.BoxGeometry(width, height, 0.16), m.graphite);
  for (const [w, h, x, y] of [[width + 0.1, 0.06, 0, height / 2], [width + 0.1, 0.06, 0, -height / 2], [0.06, height, width / 2, 0], [0.06, height, -width / 2, 0]] as const) {
    part(g, new THREE.BoxGeometry(w, h, 0.2), m.steel, x, y);
  }
  // Refused ones are spread along the diagonal first so the plate does not read as two lopsided halves.
  const order = Array.from({ length: facts.total }, (_, index) => index).sort((a, b) => ((a % columns) + Math.floor(a / columns)) % 2 - ((b % columns) + Math.floor(b / columns)) % 2 || a - b);
  const refusedAt = new Set(order.slice(0, facts.refused));
  for (let index = 0; index < facts.total; index += 1) {
    const x = ((index % columns) - (columns - 1) / 2) * pitch;
    const y = ((rows - 1) / 2 - Math.floor(index / columns)) * pitch;
    const refused = refusedAt.has(index);
    torus(g, 0.23, 0.03, 0.09, m.steel, x, y);
    disc(g, 0.2, 0.06, 0.1, refused ? m.red : m.brass, x, y, refused ? "refused" : "admitted");
    if (refused) {
      for (const sign of [1, -1]) {
        const bar = part(g, new THREE.BoxGeometry(0.28, 0.045, 0.02), m.graphite, x, y, 0.14);
        bar.rotation.z = (sign * Math.PI) / 4;
      }
    } else {
      part(g, new THREE.BoxGeometry(0.05, 0.2, 0.02), m.graphite, x, y, 0.14);
    }
  }
  return g;
}

/** A base with a tower for each signal, each topped differently. */
function towers(m: Materials, facts: Extract<ObjectFacts, { kind: "towers" }>) {
  const g = new THREE.Group();
  const count = facts.signals;
  part(g, cylinder(0.95, 1.0, 0.14, 72), m.graphite, 0, -0.7);
  part(g, cylinder(0.97, 0.97, 0.03, 72), m.steel, 0, -0.62);
  const heights = [1.15, 1.6, 0.9, 1.3, 1.0];
  const tops = [
    () => new THREE.SphereGeometry(0.17, 24, 16),
    () => new THREE.BoxGeometry(0.28, 0.28, 0.28),
    () => new THREE.ConeGeometry(0.19, 0.34, 24),
  ];
  for (let index = 0; index < count; index += 1) {
    const x = (index - (count - 1) / 2) * 0.62;
    const height = heights[index % heights.length]!;
    part(g, cylinder(0.12, 0.14, height, 32), m.steel, x, -0.62 + height / 2, 0, "signal");
    for (const at of [0.3, 0.6]) part(g, cylinder(0.155, 0.155, 0.03, 32), m.graphite, x, -0.62 + height * at);
    part(g, tops[index % tops.length]!(), m.brass, x, -0.62 + height + 0.2);
  }
  return g;
}

/** The cluster's own wire-and-sphere language: a faceted wire globe, a point at each corner and a solid core. */
function cluster(m: Materials) {
  const g = new THREE.Group();
  const shell = new THREE.IcosahedronGeometry(0.9, 1);
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(shell), m.wire));
  const seen = new Set<string>();
  const dot = new THREE.SphereGeometry(0.06, 14, 10);
  const position = shell.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const y = position.getY(index);
    const z = position.getZ(index);
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    part(g, dot, m.steel, x, y, z, "point");
  }
  part(g, new THREE.SphereGeometry(0.42, 32, 20), m.graphite);
  part(g, new THREE.SphereGeometry(0.12, 20, 14), m.brass);
  return g;
}

/** Two stacks of discs side by side, the original and its restored copy, with an arrow from one to the other. */
function drums(m: Materials) {
  const g = new THREE.Group();
  for (const [x, copy] of [[-0.66, false], [0.66, true]] as const) {
    for (let level = 0; level < 3; level += 1) {
      const y = -0.5 + level * 0.5;
      part(g, cylinder(0.4, 0.4, 0.4, 56), copy ? m.brass : m.steel, x, y, 0, "drum-disc");
      torus(g, 0.4, 0.02, 0, m.graphite, x, y + 0.2).rotation.x = Math.PI / 2;
    }
    part(g, cylinder(0.43, 0.43, 0.06, 56), m.graphite, x, -0.74);
  }
  const arrow = part(g, new THREE.ConeGeometry(0.1, 0.26, 20), m.steel, 0.12, 0, 0);
  arrow.rotation.z = -Math.PI / 2;
  const shaft = part(g, cylinder(0.035, 0.035, 0.4, 14), m.steel, -0.12, 0, 0);
  shaft.rotation.z = Math.PI / 2;
  return g;
}

/** The object for a set of facts, scaled to a common size and centred on its own middle so a turn happens about it. */
export function buildObject(facts: ObjectFacts, materials: Materials): THREE.Group {
  const body =
    facts.kind === "wheel" ? wheel(materials, facts)
    : facts.kind === "stopwatch" ? stopwatch(materials, facts)
    : facts.kind === "gate" ? gate(materials, facts)
    : facts.kind === "towers" ? towers(materials, facts)
    : facts.kind === "cluster" ? cluster(materials)
    : drums(materials);

  const box = new THREE.Box3().setFromObject(body);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  body.position.sub(centre);
  const holder = new THREE.Group();
  holder.add(body);
  holder.scale.setScalar(2.0 / Math.max(size.x, size.y, size.z));
  // The composed starting pose: leaned back a little, so the front and the top both show.
  const tilt = new THREE.Group();
  tilt.rotation.set(0.2, 0, facts.kind === "towers" ? -0.18 : -0.1);
  tilt.add(holder);
  return tilt;
}

/** Releases what a set of objects holds on the graphics card. */
export function disposeObject(root: THREE.Object3D) {
  root.traverse((node) => {
    const drawn = node as THREE.Mesh | THREE.LineSegments;
    drawn.geometry?.dispose();
  });
}

export function disposeMaterials(materials: Materials) {
  for (const material of Object.values(materials)) material.dispose();
}
