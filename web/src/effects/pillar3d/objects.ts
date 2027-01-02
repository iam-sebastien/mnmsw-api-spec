import * as THREE from "three";
import { RoundedBoxGeometry } from "three-stdlib";
import type { PillarKind } from "./kinds";

/**
 * One recognisable object per pillar, each built around the parts that set its silhouette: the helm's rim and seven
 * spokes (one per node), the container's frame and corrugation, the padlock's shackle, the gauge's barrel and connector.
 * Every object is centred on the origin and fits a sphere of the radius given in OBJECTS, so one camera rule frames all.
 */

/** One lighting recipe and one palette for the set: dark housing, gold edge, satin face, grey fasteners, teal indicator. */
export interface PillarMaterials {
  housing: THREE.MeshStandardMaterial;
  edge: THREE.MeshStandardMaterial;
  face: THREE.MeshStandardMaterial;
  fastener: THREE.MeshStandardMaterial;
  mark: THREE.MeshStandardMaterial;
  indicator: THREE.MeshStandardMaterial;
}

export function createMaterials(): PillarMaterials {
  return {
    housing: new THREE.MeshStandardMaterial({ color: 0x232b35, metalness: 0.45, roughness: 0.5 }),
    edge: new THREE.MeshStandardMaterial({ color: 0xcbb58d, metalness: 0.92, roughness: 0.27 }),
    face: new THREE.MeshStandardMaterial({ color: 0x10161d, metalness: 0.1, roughness: 0.88 }),
    fastener: new THREE.MeshStandardMaterial({ color: 0x9a9fa3, metalness: 1, roughness: 0.42 }),
    mark: new THREE.MeshStandardMaterial({ color: 0xe9e4d8, metalness: 0, roughness: 0.7 }),
    indicator: new THREE.MeshStandardMaterial({ color: 0x86aaa6, emissive: 0x2f5551, metalness: 0.2, roughness: 0.35 }),
  };
}

export function disposeMaterials(materials: PillarMaterials): void {
  Object.values(materials).forEach((material) => material.dispose());
}

/** Frees the geometry of everything under `root`; the shared materials belong to whoever made them. */
export function disposeGeometry(root: THREE.Object3D): void {
  const done = new Set<THREE.BufferGeometry>();
  root.traverse((node) => {
    const geometry = (node as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (geometry && !done.has(geometry)) {
      done.add(geometry);
      geometry.dispose();
    }
  });
}

const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
  const item = new THREE.Mesh(geometry, material);
  item.position.set(x, y, z);
  return item;
};

/** A cylinder whose axis runs along z, the way a dial or a hub faces the viewer. */
const axial = (top: number, bottom: number, length: number, segments = 32) =>
  new THREE.CylinderGeometry(top, bottom, length, segments).rotateX(Math.PI / 2);

function buildHelm({ housing, edge, indicator }: PillarMaterials): THREE.Group {
  const helm = new THREE.Group();
  const spoke = new THREE.CylinderGeometry(0.036, 0.036, 0.9, 12);
  const knob = new THREE.SphereGeometry(0.078, 18, 12);

  helm.add(mesh(new THREE.TorusGeometry(0.78, 0.06, 20, 72), edge));
  helm.add(mesh(axial(0.21, 0.21, 0.2), housing));
  helm.add(mesh(axial(0.1, 0.1, 0.27), indicator));

  // Seven spokes, one for each node, each ending in a handle past the rim.
  for (let i = 0; i < 7; i += 1) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * 2 * Math.PI) / 7;
    arm.add(mesh(spoke, edge, 0, 0.6, 0));
    const handle = mesh(knob, edge, 0, 1.08, 0);
    handle.scale.set(1, 1.55, 1);
    arm.add(handle);
    helm.add(arm);
  }
  return helm;
}

function buildContainer({ housing, edge, indicator, fastener }: PillarMaterials): THREE.Group {
  const container = new THREE.Group();
  const [length, height, depth] = [1.7, 0.84, 0.84];
  const bar = 0.07;

  container.add(mesh(new THREE.BoxGeometry(length, height, depth), housing));

  // Corrugated sides: one instanced ridge repeated along both long faces, in steel so it catches the key light.
  const ridge = new THREE.BoxGeometry(0.06, height - 0.16, 0.035);
  const ridges = new THREE.InstancedMesh(ridge, fastener, 28);
  const placer = new THREE.Object3D();
  let slot = 0;
  for (const side of [1, -1]) {
    for (let i = 0; i < 14; i += 1) {
      placer.position.set(-0.7 + i * (1.4 / 13), 0, side * (depth / 2 + 0.004));
      placer.updateMatrix();
      ridges.setMatrixAt(slot, placer.matrix);
      slot += 1;
    }
  }
  container.add(ridges);

  // The frame: twelve edges in metal, each a box that overlaps its corners.
  const [hx, hy, hz] = [length / 2, height / 2, depth / 2];
  const alongX = new THREE.BoxGeometry(length + bar, bar, bar);
  const alongY = new THREE.BoxGeometry(bar, height + bar, bar);
  const alongZ = new THREE.BoxGeometry(bar, bar, depth + bar);
  for (const sy of [1, -1]) {
    for (const sz of [1, -1]) container.add(mesh(alongX, edge, 0, sy * hy, sz * hz));
    for (const sx of [1, -1]) container.add(mesh(alongZ, edge, sx * hx, sy * hy, 0));
  }
  for (const sx of [1, -1]) for (const sz of [1, -1]) container.add(mesh(alongY, edge, sx * hx, 0, sz * hz));

  // The door end: a centre post and a locking rod on each door.
  container.add(mesh(new THREE.BoxGeometry(0.03, height - 0.1, 0.05), edge, hx + 0.01, 0, 0));
  const rod = new THREE.CylinderGeometry(0.018, 0.018, height - 0.16, 10);
  for (const z of [-0.2, -0.1, 0.1, 0.2]) container.add(mesh(rod, fastener, hx + 0.04, 0, z));

  // The digest: a tag on the side that carries it.
  container.add(mesh(new THREE.BoxGeometry(0.52, 0.12, 0.02), indicator, -0.38, 0.2, hz + 0.03));
  return container;
}

function buildPadlock({ edge, face, indicator, fastener }: PillarMaterials): THREE.Group {
  const padlock = new THREE.Group();
  const lift = -0.36; // centres the whole lock, shackle included

  padlock.add(mesh(new RoundedBoxGeometry(1.1, 0.9, 0.42, 4, 0.12), edge, 0, lift, 0));
  padlock.add(mesh(new RoundedBoxGeometry(0.92, 0.72, 0.44, 3, 0.08), face, 0, lift, 0));

  const shackle = new THREE.Group();
  shackle.position.y = lift + 0.45;
  shackle.add(mesh(new THREE.TorusGeometry(0.34, 0.075, 16, 48, Math.PI), edge, 0, 0.3, 0));
  const leg = new THREE.CylinderGeometry(0.075, 0.075, 0.3, 16);
  shackle.add(mesh(leg, edge, -0.34, 0.15, 0), mesh(leg, edge, 0.34, 0.15, 0));
  padlock.add(shackle);

  // The keyhole: a ring, a disc that lights as the indicator, and the slot.
  padlock.add(mesh(new THREE.TorusGeometry(0.115, 0.025, 12, 32), edge, 0, lift + 0.07, 0.225));
  padlock.add(mesh(new THREE.CircleGeometry(0.09, 28), indicator, 0, lift + 0.07, 0.226));
  padlock.add(mesh(new THREE.BoxGeometry(0.035, 0.16, 0.01), face, 0, lift - 0.06, 0.228));

  const screw = axial(0.036, 0.036, 0.03, 14);
  for (const sx of [-0.4, 0.4]) for (const sy of [-0.27, 0.27]) padlock.add(mesh(screw, fastener, sx, lift + sy, 0.225));
  return padlock;
}

function buildDial({ housing, edge, face, mark, fastener, indicator }: PillarMaterials): THREE.Group {
  const dial = new THREE.Group();
  const shift = 0.17; // centres the barrel and its connector together

  dial.add(mesh(axial(0.82, 0.82, 0.46, 56), housing, 0, 0, shift));
  dial.add(mesh(new THREE.TorusGeometry(0.82, 0.055, 16, 64), edge, 0, 0, 0.23 + shift));
  dial.add(mesh(new THREE.CircleGeometry(0.76, 64), face, 0, 0, 0.232 + shift));

  // A sweep of 33 ticks over 270 degrees, every fourth one long: one instanced mesh.
  const tick = new THREE.BoxGeometry(0.022, 0.1, 0.012);
  const ticks = new THREE.InstancedMesh(tick, mark, 33);
  const placer = new THREE.Object3D();
  for (let i = 0; i < 33; i += 1) {
    const angle = (-135 + (i * 270) / 32) * (Math.PI / 180);
    const long = i % 4 === 0;
    placer.position.set(Math.sin(angle) * (long ? 0.6 : 0.63), Math.cos(angle) * (long ? 0.6 : 0.63), 0.24 + shift);
    placer.rotation.set(0, 0, -angle);
    placer.scale.set(1, long ? 1.6 : 1, 1);
    placer.updateMatrix();
    ticks.setMatrixAt(i, placer.matrix);
  }
  dial.add(ticks);

  const needle = new THREE.Group();
  needle.position.z = 0.25 + shift;
  needle.rotation.z = -0.55;
  needle.add(mesh(new THREE.BoxGeometry(0.03, 0.6, 0.016), indicator, 0, 0.2, 0));
  needle.add(mesh(axial(0.065, 0.065, 0.05, 20), edge, 0, 0, 0.012));
  dial.add(needle);

  // The back: a cable connector and its hex nut, which give the side view its profile.
  dial.add(mesh(axial(0.2, 0.2, 0.38, 28), edge, 0, 0, -0.42 + shift));
  dial.add(mesh(axial(0.27, 0.27, 0.07, 6), fastener, 0, 0, -0.27 + shift));
  return dial;
}

export interface PillarObject {
  build: (materials: PillarMaterials) => THREE.Group;
  /** Radius of a sphere that holds the object through a whole turn. */
  radius: number;
  /** The starting three-quarter pose, kept on an inner group inside the turntable pivot. */
  pose: { x: number; y: number };
}

export const OBJECTS: Record<PillarKind, PillarObject> = {
  helm: { build: buildHelm, radius: 1.25, pose: { x: 0.2, y: -0.5 } },
  container: { build: buildContainer, radius: 1.12, pose: { x: 0.28, y: -0.62 } },
  padlock: { build: buildPadlock, radius: 1.0, pose: { x: 0.1, y: -0.45 } },
  dial: { build: buildDial, radius: 1.08, pose: { x: 0.2, y: -0.75 } },
};
