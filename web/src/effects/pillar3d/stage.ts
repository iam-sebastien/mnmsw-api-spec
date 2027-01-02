import * as THREE from "three";
import { RoomEnvironment } from "three-stdlib";
import type { PillarKind } from "./kinds";
import { OBJECTS, createMaterials, disposeGeometry, disposeMaterials } from "./objects";
import {
  advance,
  createTurntable,
  fitDistance,
  hover,
  pointerYaw,
  release,
  snap,
  turnBy,
  type Turntable,
} from "./turntable";

/**
 * One WebGL renderer for the whole grid. Each card keeps an ordinary 2D canvas; when a visible card's object has moved,
 * the shared renderer draws it into its own off-screen buffer and the result is copied across straight away. That is one
 * GPU context for four cards, and cards that are off screen or at rest cost nothing: the loop stops asking for frames
 * once every object has settled.
 */

const FOV = 30;
const MAX_PIXEL_RATIO = 2;
const MAX_FRAME = 0.05;

export interface PillarStage {
  /** Draws `kind` into `canvas` and turns it with the pointer over `card`. Returns a function that undoes it. */
  register(kind: PillarKind, card: HTMLElement, canvas: HTMLCanvasElement): () => void;
  /** One step of the explicit turn control, for keyboard and touch. */
  turn(kind: PillarKind): void;
  dispose(): void;
}

interface Slot {
  kind: PillarKind;
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  camera: THREE.PerspectiveCamera;
  pivot: THREE.Group;
  turntable: Turntable;
  radius: number;
  width: number;
  height: number;
  visible: boolean;
  dirty: boolean;
  stop: () => void;
}

export function createPillarStage({ reducedMotion }: { reducedMotion: boolean }): PillarStage {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  const pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  // One lighting recipe: a broad warm key, a cooler edge light from behind, a low fill, and a soft room for the metal.
  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight(0xfff1d6, 2.2);
  key.position.set(2.5, 3, 4);
  const edgeLight = new THREE.DirectionalLight(0x9fc7ff, 1.6);
  edgeLight.position.set(-4, 1.5, -2.5);
  scene.add(key, edgeLight, new THREE.HemisphereLight(0x8fa4b8, 0x10141a, 0.35));
  const generator = new THREE.PMREMGenerator(renderer);
  const roomScene = RoomEnvironment();
  const room = generator.fromScene(roomScene, 0.04);
  roomScene.traverse((node) => {
    const item = node as THREE.Mesh;
    item.geometry?.dispose();
    (item.material as THREE.Material | undefined)?.dispose();
  });
  scene.environment = room.texture;
  scene.environmentIntensity = 0.5;
  generator.dispose();

  const materials = createMaterials();
  const slots = new Set<Slot>();
  const byCanvas = new Map<Element, Slot>();
  let bufferWidth = 0;
  let bufferHeight = 0;
  let frame = 0;
  let last = 0;
  let disposed = false;

  const schedule = () => {
    if (!frame && !disposed) frame = requestAnimationFrame(tick);
  };

  const measure = (slot: Slot) => {
    const rect = slot.canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    if (width === slot.width && height === slot.height) return;
    slot.width = width;
    slot.height = height;
    slot.canvas.width = Math.round(width * pixelRatio);
    slot.canvas.height = Math.round(height * pixelRatio);
    slot.camera.aspect = width / height;
    slot.camera.position.z = fitDistance(slot.radius, FOV, width / height);
    slot.camera.updateProjectionMatrix();
    slot.dirty = true;
    schedule();
  };

  const draw = (slot: Slot) => {
    if (slot.width !== bufferWidth || slot.height !== bufferHeight) {
      renderer.setSize(slot.width, slot.height, false);
      bufferWidth = slot.width;
      bufferHeight = slot.height;
    }
    slots.forEach((other) => { other.pivot.visible = other === slot; });
    slot.pivot.rotation.y = slot.turntable.angle;
    renderer.render(scene, slot.camera);
    slot.context.clearRect(0, 0, slot.canvas.width, slot.canvas.height);
    slot.context.drawImage(renderer.domElement, 0, 0, slot.canvas.width, slot.canvas.height);
  };

  function tick(now: number) {
    frame = 0;
    const dt = last ? Math.min((now - last) / 1000, MAX_FRAME) : 1 / 60;
    last = now;
    let moving = false;
    slots.forEach((slot) => {
      if (!slot.visible) return;
      if (!reducedMotion) {
        const before = slot.turntable.angle;
        if (advance(slot.turntable, dt)) moving = true;
        if (slot.turntable.angle !== before) slot.dirty = true;
      }
      if (slot.dirty) {
        draw(slot);
        slot.dirty = false;
      }
    });
    if (moving) schedule();
    else last = 0;
  }

  const observer =
    typeof IntersectionObserver === "undefined"
      ? undefined
      : new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            const slot = byCanvas.get(entry.target);
            if (!slot) return;
            slot.visible = entry.isIntersecting;
            if (slot.visible) slot.dirty = true;
          });
          schedule();
        });

  const resizer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver((entries) => {
    entries.forEach((entry) => {
      const slot = byCanvas.get(entry.target);
      if (slot) measure(slot);
    });
  });

  const markAllDirty = () => {
    slots.forEach((slot) => { slot.dirty = true; });
    schedule();
  };
  const onContextLost = (event: Event) => event.preventDefault();
  renderer.domElement.addEventListener("webglcontextlost", onContextLost);
  renderer.domElement.addEventListener("webglcontextrestored", markAllDirty);

  return {
    register(kind, card, canvas) {
      const context = canvas.getContext("2d");
      if (!context) return () => {};
      const { build, radius, pose } = OBJECTS[kind];

      // The pose lives on an inner group; the pivot above it is the turntable and stays neutral.
      const model = build(materials);
      model.rotation.set(pose.x, pose.y, 0);
      const pivot = new THREE.Group();
      pivot.add(model);
      pivot.visible = false;
      scene.add(pivot);

      const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50);
      const turntable = createTurntable();
      const slot: Slot = {
        kind, canvas, context, camera, pivot, turntable, radius,
        width: 0, height: 0, visible: observer === undefined, dirty: true, stop: () => {},
      };
      slots.add(slot);
      byCanvas.set(canvas, slot);
      observer?.observe(canvas);
      resizer?.observe(canvas);
      measure(slot);

      const onPointer = (event: PointerEvent) => {
        if (event.pointerType === "touch") return;
        hover(turntable, pointerYaw(event.clientX, canvas.getBoundingClientRect()));
        schedule();
      };
      const onLeave = () => {
        release(turntable);
        schedule();
      };
      if (!reducedMotion) {
        card.addEventListener("pointerenter", onPointer);
        card.addEventListener("pointermove", onPointer);
        card.addEventListener("pointerleave", onLeave);
        card.addEventListener("pointercancel", onLeave);
      }

      slot.stop = () => {
        card.removeEventListener("pointerenter", onPointer);
        card.removeEventListener("pointermove", onPointer);
        card.removeEventListener("pointerleave", onLeave);
        card.removeEventListener("pointercancel", onLeave);
        observer?.unobserve(canvas);
        resizer?.unobserve(canvas);
        byCanvas.delete(canvas);
        slots.delete(slot);
        scene.remove(pivot);
        disposeGeometry(pivot);
        context.clearRect(0, 0, canvas.width, canvas.height);
      };
      schedule();
      return slot.stop;
    },

    turn(kind) {
      slots.forEach((slot) => {
        if (slot.kind !== kind) return;
        turnBy(slot.turntable);
        if (reducedMotion) {
          snap(slot.turntable);
          slot.dirty = true;
        }
      });
      schedule();
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      slots.forEach((slot) => slot.stop());
      observer?.disconnect();
      resizer?.disconnect();
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", markAllDirty);
      disposeMaterials(materials);
      room.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
