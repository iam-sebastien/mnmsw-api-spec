import * as THREE from "three";
import { factsFor } from "./facts";
import { buildObject, createMaterials, disposeMaterials, disposeObject } from "./models";
import { advance, along, release, type Turn } from "./turn";

export interface StageOptions {
  /** Reduced motion: each object is drawn once in its composed pose and never turns. */
  reduced: boolean;
  /** The browser took the graphics context away. */
  onLost: () => void;
}

interface Item {
  row: HTMLElement;
  surface: HTMLCanvasElement;
  paint: CanvasRenderingContext2D;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  pivot: THREE.Group;
  turn: Turn;
  /** On screen, or close to it. */
  near: boolean;
  dirty: boolean;
}

/** Each object's resting turn, so a flat one shows its face and its edge. */
const BASE: Record<string, number> = { wheel: -0.5, stopwatch: -0.45, gate: -0.5, towers: -0.35, cluster: 0.3, drums: -0.4 };
const DISTANCE = 4.8;

function lights(scene: THREE.Scene) {
  scene.add(new THREE.HemisphereLight(0xd5efff, 0x364453, 0.95));
  for (const [x, y, z, intensity, color] of [[-3, 4, 5, 1.25, 0xefefe6], [3, 1, -2, 1.25, 0xabdcff], [2, -3, 3, 0.85, 0xf4c6a0]] as const) {
    const light = new THREE.DirectionalLight(color, intensity);
    light.position.set(x, y, z);
    scene.add(light);
  }
}

/**
 * Turns the canvases inside `list` (each marked `data-object` and inside its row's link) into six small lit objects. One renderer
 * draws them all: it draws an object only when its row is on screen and something about it changed, copies the picture onto that
 * row's own canvas, and asks for another frame only while something is still moving. Returns the function that puts everything away.
 * Throws if there is no graphics context to be had.
 */
export function mountStage(list: HTMLElement, options: StageOptions): () => void {
  const surfaces = [...list.querySelectorAll<HTMLCanvasElement>("canvas[data-object]")];
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.86;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const materials = createMaterials();
  const items: Item[] = [];
  for (const surface of surfaces) {
    const row = surface.closest<HTMLElement>("a");
    const paint = surface.getContext("2d");
    const facts = factsFor(row?.getAttribute("href") ?? "");
    if (!row || !paint || !facts) continue;
    const scene = new THREE.Scene();
    const pivot = new THREE.Group();
    pivot.add(buildObject(facts, materials));
    scene.add(pivot);
    lights(scene);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 30);
    camera.position.z = DISTANCE;
    const base = BASE[facts.kind] ?? 0;
    items.push({ row, surface, paint, scene, camera, pivot, turn: { base, angle: base, spin: 0, x: 0, hover: false }, near: false, dirty: true });
  }

  let frame = 0;
  let previous = 0;
  let live = true;

  const schedule = () => {
    if (live && !frame && !document.hidden) frame = requestAnimationFrame(tick);
  };

  const draw = (item: Item) => {
    const width = item.surface.clientWidth;
    const height = item.surface.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    const canvas = renderer.domElement;
    if (item.surface.width !== canvas.width || item.surface.height !== canvas.height) {
      item.surface.width = canvas.width;
      item.surface.height = canvas.height;
    }
    item.camera.aspect = width / height;
    item.camera.position.z = DISTANCE / Math.min(1, width / height);
    item.camera.updateProjectionMatrix();
    renderer.render(item.scene, item.camera);
    item.paint.clearRect(0, 0, item.surface.width, item.surface.height);
    item.paint.drawImage(canvas, 0, 0);
  };

  function tick(time: number) {
    frame = 0;
    // A frame asked for before the context was lost (or the stage put away) must not draw onto what is gone.
    if (!live) return;
    const dt = Math.min(0.05, Math.max(0, (time - previous) / 1000));
    previous = time;
    let again = false;
    for (const item of items) {
      if (!item.near) continue;
      const { turn, moving } = advance(item.turn, dt, options.reduced);
      // The last step of the way home is a snap to the exact resting angle, not a move: it must be drawn too.
      const stepped = Math.abs(turn.angle - item.turn.angle) > 1e-6;
      item.turn = turn;
      if (!item.dirty && !moving && !stepped) continue;
      item.pivot.rotation.y = turn.angle;
      draw(item);
      item.dirty = false;
      again = again || moving;
    }
    if (again) schedule();
  }

  const letGo = (item: Item) => {
    item.turn = release(item.turn);
    item.dirty = true;
    schedule();
  };

  const visible = new IntersectionObserver(
    (entries) => {
    for (const entry of entries) {
      const item = items.find((candidate) => candidate.row === entry.target);
      if (!item) continue;
      item.near = entry.isIntersecting;
      item.dirty = true;
      if (!item.near) item.turn = release(item.turn);
    }
    schedule();
  },
    // A little ahead of the window, so an object is drawn before it slides into view.
    { rootMargin: "80px 0px" },
  );
  const resized = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const item = items.find((candidate) => candidate.surface === entry.target);
      if (item) item.dirty = true;
    }
    schedule();
  });

  const cleanups: Array<() => void> = [];
  for (const item of items) {
    visible.observe(item.row);
    resized.observe(item.surface);
    const listen = <K extends keyof HTMLElementEventMap>(type: K, handler: (event: HTMLElementEventMap[K]) => void) => {
      item.row.addEventListener(type, handler);
      cleanups.push(() => item.row.removeEventListener(type, handler));
    };
    if (!options.reduced) {
      listen("pointermove", (event) => {
        if (event.pointerType === "touch") return;
        const box = item.row.getBoundingClientRect();
        item.turn = { ...item.turn, hover: true, x: along(event.clientX, box.left, box.width) };
        schedule();
      });
      listen("pointerleave", () => letGo(item));
      listen("pointercancel", () => letGo(item));
      // A keyboard visitor gets the slow turn when the row has focus, without the lean.
      listen("focusin", () => {
        item.turn = { ...item.turn, hover: true, x: 0 };
        schedule();
      });
      listen("focusout", () => letGo(item));
    }
  }

  const letAllGo = () => items.forEach(letGo);
  const onVisibility = () => (document.hidden ? letAllGo() : schedule());
  window.addEventListener("blur", letAllGo);
  document.addEventListener("visibilitychange", onVisibility);

  const lost = (event: Event) => {
    event.preventDefault();
    live = false;
    options.onLost();
  };
  renderer.domElement.addEventListener("webglcontextlost", lost);

  return () => {
    live = false;
    if (frame) cancelAnimationFrame(frame);
    visible.disconnect();
    resized.disconnect();
    for (const undo of cleanups) undo();
    window.removeEventListener("blur", letAllGo);
    document.removeEventListener("visibilitychange", onVisibility);
    renderer.domElement.removeEventListener("webglcontextlost", lost);
    for (const item of items) disposeObject(item.scene);
    disposeMaterials(materials);
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
