import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { KIND_BY_PATH, KIND_NOUN, type PillarKind } from "./kinds";
import { OBJECTS, createMaterials, disposeGeometry, disposeMaterials } from "./objects";
import { PLATFORM_PAGES } from "@/content/platform";

const KINDS = Object.keys(OBJECTS) as PillarKind[];

/** The distance from the origin to the farthest point of any part, counting every instance of an instanced mesh. */
function farthest(root: THREE.Object3D): number {
  root.updateMatrixWorld(true);
  const vertex = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  let max = 0;
  root.traverse((node) => {
    const part = node as THREE.Mesh;
    if (!part.isMesh) return;
    const position = part.geometry.getAttribute("position");
    const instanced = (part as unknown as THREE.InstancedMesh).isInstancedMesh ? (part as unknown as THREE.InstancedMesh) : null;
    for (let instance = 0; instance < (instanced?.count ?? 1); instance += 1) {
      if (instanced) instanced.getMatrixAt(instance, matrix).premultiply(part.matrixWorld);
      else matrix.copy(part.matrixWorld);
      for (let index = 0; index < position.count; index += 1) {
        max = Math.max(max, vertex.fromBufferAttribute(position, index).applyMatrix4(matrix).length());
      }
    }
  });
  return max;
}

describe("pillar objects", () => {
  it("has an object and a spoken name for every pillar on the home page", () => {
    expect(PLATFORM_PAGES.map((page) => KIND_BY_PATH[page.path])).toEqual(["helm", "container", "padlock", "dial"]);
    for (const kind of KINDS) expect(KIND_NOUN[kind]).toMatch(/^[a-z]+$/);
  });

  it.each(KINDS)("builds the %s centred on the origin, inside the sphere the camera is fitted to", (kind) => {
    const { build, radius } = OBJECTS[kind];
    const materials = createMaterials();
    const group = build(materials);
    group.updateMatrixWorld(true);

    expect(group.children.length).toBeGreaterThan(3);
    expect(new THREE.Box3().setFromObject(group).getCenter(new THREE.Vector3()).length()).toBeLessThan(0.15);
    // Every part stays inside the sphere the camera is fitted to, and the object really uses most of it.
    const reach = farthest(group);
    expect(reach).toBeLessThanOrEqual(radius);
    expect(reach).toBeGreaterThan(radius * 0.75);

    disposeGeometry(group);
    disposeMaterials(materials);
  });

  it("gives the helm seven spokes, one for each node", () => {
    const helm = OBJECTS.helm.build(createMaterials());
    expect(helm.children.filter((child) => child.type === "Group")).toHaveLength(7);
  });

  it("repeats the dial's markings and the container's corrugation as one instanced mesh each", () => {
    const instanced = (kind: PillarKind) => OBJECTS[kind].build(createMaterials()).children.filter((child) => (child as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[];

    expect(instanced("dial").map((mesh) => mesh.count)).toEqual([33]);
    expect(instanced("container").map((mesh) => mesh.count)).toEqual([28]);
  });

  it("draws every object from the same few materials", () => {
    const materials = createMaterials();
    const used = new Set<THREE.Material>();
    for (const kind of KINDS) {
      OBJECTS[kind].build(materials).traverse((node) => {
        const material = (node as THREE.Mesh).material as THREE.Material | undefined;
        if (material) used.add(material);
      });
    }
    expect([...used].every((material) => Object.values(materials).includes(material as THREE.MeshStandardMaterial))).toBe(true);
    expect(used.size).toBeLessThanOrEqual(Object.keys(materials).length);
  });

  it("starts each object in its own three-quarter pose", () => {
    for (const kind of KINDS) {
      const { x, y } = OBJECTS[kind].pose;
      expect(Math.abs(y)).toBeGreaterThan(0.3);
      expect(Math.abs(x)).toBeLessThan(0.5);
    }
  });

  it("frees each geometry once, however many parts share it, and every material", () => {
    const materials = createMaterials();
    const group = OBJECTS.helm.build(materials);
    const shared = new Set<THREE.BufferGeometry>();
    group.traverse((node) => {
      const geometry = (node as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (geometry) shared.add(geometry);
    });
    const spies = [...shared].map((geometry) => vi.spyOn(geometry, "dispose"));
    const materialSpies = Object.values(materials).map((material) => vi.spyOn(material, "dispose"));

    disposeGeometry(group);
    disposeMaterials(materials);

    expect(spies.length).toBeGreaterThan(0);
    spies.forEach((spy) => expect(spy).toHaveBeenCalledTimes(1));
    materialSpies.forEach((spy) => expect(spy).toHaveBeenCalledTimes(1));
  });
});
