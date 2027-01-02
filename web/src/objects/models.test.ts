import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { EVIDENCE } from "@/content/evidence";
import { factsFor, type ObjectFacts } from "./facts";
import { buildObject, createMaterials, disposeMaterials, disposeObject } from "./models";

const materials = createMaterials();

const facts = (href: string): ObjectFacts => {
  const found = factsFor(href);
  if (!found) throw new Error(`no facts for ${href}`);
  return found;
};
const parts = (root: THREE.Object3D, tag: string) => {
  const found: THREE.Object3D[] = [];
  root.traverse((node) => {
    if (node.userData.part === tag) found.push(node);
  });
  return found;
};
const colour = (node: THREE.Object3D) => ((node as THREE.Mesh).material as THREE.MeshPhongMaterial).color.getHex();

describe("the six small objects", () => {
  it("each is a real, finite shape of the same size, centred on its own middle", () => {
    for (const link of EVIDENCE) {
      const object = buildObject(facts(link.href), materials);
      object.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(object);
      const size = box.getSize(new THREE.Vector3());
      const centre = box.getCenter(new THREE.Vector3());
      expect(Number.isFinite(size.x + size.y + size.z), link.href).toBe(true);
      expect(Math.max(size.x, size.y, size.z), link.href).toBeGreaterThan(1.6);
      expect(Math.max(size.x, size.y, size.z), link.href).toBeLessThan(2.5);
      // Turning about the middle must not swing it out of the picture.
      expect(Math.hypot(centre.x, centre.y, centre.z), link.href).toBeLessThan(0.35);
    }
  });

  it("the wheel has a knob for each node, brass for the control planes and steel for the workers", () => {
    const wheel = buildObject(facts("/kubernetes"), materials);
    expect(parts(wheel, "control-plane")).toHaveLength(3);
    expect(parts(wheel, "worker")).toHaveLength(4);
    expect(new Set(parts(wheel, "control-plane").map(colour)).size).toBe(1);
    expect(colour(parts(wheel, "control-plane")[0]!)).not.toBe(colour(parts(wheel, "worker")[0]!));
  });

  it("the stopwatch is set to the run's own time", () => {
    const watch = buildObject(facts("/ci-cd"), materials);
    const [minute] = parts(watch, "minute-hand");
    const [hour] = parts(watch, "hour-hand");
    expect(minute!.userData.angle).toBeCloseTo((46 / 60) * Math.PI * 2);
    expect(hour!.userData.angle).toBeCloseTo(((1 + 46 / 60) / 12) * Math.PI * 2);
    // Clockwise from twelve is a negative turn about the axis toward the viewer.
    expect(minute!.rotation.z).toBeCloseTo(-minute!.userData.angle);
  });

  it("the gate has a lock for each request, two of four in red for the two refused", () => {
    const plate = buildObject(facts("/devsecops"), materials);
    const refused = parts(plate, "refused");
    const admitted = parts(plate, "admitted");
    expect(refused).toHaveLength(2);
    expect(admitted).toHaveLength(2);
    expect(new Set(refused.map(colour))).toEqual(new Set([0xc98787]));
    expect(admitted.map(colour)).not.toContain(0xc98787);
  });

  it("the refused locks are not all in one row or one column", () => {
    const plate = buildObject(facts("/devsecops"), materials);
    plate.updateMatrixWorld(true);
    const spots = parts(plate, "refused").map((node) => node.getWorldPosition(new THREE.Vector3()));
    const flat = parts(plate, "admitted").concat(parts(plate, "refused")).map((node) => node.position);
    expect(new Set(flat.map((at) => at.x.toFixed(2))).size).toBe(2);
    expect(new Set(flat.map((at) => at.y.toFixed(2))).size).toBe(2);
    expect(Math.abs(spots[0]!.x - spots[1]!.x) + Math.abs(spots[0]!.y - spots[1]!.y)).toBeGreaterThan(0.3);
  });

  it("the towers are one for each signal", () => {
    expect(parts(buildObject(facts("/observability"), materials), "signal")).toHaveLength(3);
  });

  it("the cluster is a faceted wire globe with a point at each corner", () => {
    const globe = buildObject(facts("/live"), materials);
    // An icosphere of detail 1 has 42 corners.
    expect(parts(globe, "point")).toHaveLength(42);
  });

  it("the restore drill is two matching stacks side by side, the original and its copy", () => {
    const pair = buildObject(facts("/kubernetes/restore-drill"), materials);
    const discs = parts(pair, "drum-disc");
    expect(discs).toHaveLength(6);
    expect(new Set(discs.map((node) => node.position.x.toFixed(2))).size).toBe(2);
  });

  it("holds no cost on the graphics card once let go", () => {
    const object = buildObject(facts("/live"), materials);
    let geometries = 0;
    object.traverse((node) => {
      const geometry = (node as THREE.Mesh).geometry;
      if (geometry) {
        geometries += 1;
        geometry.addEventListener("dispose", () => (geometries -= 1));
      }
    });
    disposeObject(object);
    expect(geometries).toBeLessThanOrEqual(1);
    disposeMaterials(materials);
  });
});
