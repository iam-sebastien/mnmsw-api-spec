import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type MutableRefObject, type RefObject } from "react";
import * as THREE from "three";
import {
  acquireGrains, createBrush, createHoverPointer, releaseGrains, setUniform, stepBrush, type HoverPointer,
} from "./orbitBrush";
import { grainFragmentShader, grainVertexShader } from "./orbitGrainShaders";

/** A press on any of these is the page's, not the planet's: the pointer is not brushing. */
const CONTROLS = "a, button, .orbit-preview";
/** Only the body at the front reacts; the ones behind it are scenery. */
const FRONT = 0.6;
const GRAIN_SIZE = 0.065;
const LONGEST_FRAME = 0.05;

/**
 * Where a mouse or pen is over the page, for every body at once. A press is a drag that turns the orbit, and touch has
 * no hover, so neither brushes. The listeners are on the window because the scene sits behind the hero's copy.
 */
export function useHoverPointer(enabled: boolean): MutableRefObject<HoverPointer> {
  const pointer = useRef(createHoverPointer());

  useEffect(() => {
    const state = pointer.current;
    state.active = false;
    if (!enabled) return;

    const release = () => { state.active = false; };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") {
        release();
        return;
      }
      state.x = event.clientX;
      state.y = event.clientY;
      const target = event.target;
      state.active = event.buttons === 0 && !(target instanceof Element && target.closest(CONTROLS));
    };
    const onOut = (event: MouseEvent) => { if (!event.relatedTarget) release(); };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("blur", release);
    document.addEventListener("mouseout", onOut);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("blur", release);
      document.removeEventListener("mouseout", onOut);
      release();
    };
  }, [enabled]);

  return pointer;
}

interface DissolveProps {
  surface: RefObject<THREE.Mesh | null>;
  /** The body's surface material: the brush and its exposure are written to its uniforms each frame. */
  material: RefObject<THREE.ShaderMaterial | null>;
  /** The same uniforms the material was given. The grains share them (colours, light, time, brush) and add their own. */
  uniforms: Record<string, THREE.IUniform>;
  focus: MutableRefObject<number>;
  hover: MutableRefObject<HoverPointer>;
}

/**
 * Brushing a body erodes its surface under the pointer. The body stays the picking surface throughout, so the hit
 * does not flicker where the solid has gone; the solid's shader clips by exposure, and grains drawn from the same
 * function stand in where it has gone. Rendered as a child of the surface mesh, so the grains turn with it. Nothing is
 * built until the first hit, and at rest the body is one solid surface.
 */
export function Dissolve({ surface, material, uniforms, focus, hover }: DissolveProps) {
  const gl = useThree((state) => state.gl);
  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null);
  const acquired = useRef(false);
  const brush = useRef(createBrush());
  const points = useRef<THREE.Points>(null);
  const grainMaterial = useRef<THREE.ShaderMaterial>(null);
  const picker = useMemo(() => ({ raycaster: new THREE.Raycaster(), ndc: new THREE.Vector2(), hit: new THREE.Vector3() }), []);
  const grainUniforms = useMemo(
    () => ({ ...uniforms, uSize: { value: GRAIN_SIZE }, uScale: { value: 400 }, uPixelRatio: { value: 1 } }),
    [uniforms],
  );

  // The grain buffer is taken on the first hit, from the frame loop, and given back when the body goes.
  useEffect(() => () => {
    if (!acquired.current) return;
    acquired.current = false;
    releaseGrains();
  }, []);

  useFrame(({ camera, size }, delta) => {
    const state = brush.current;
    const mesh = surface.current;
    let hit: THREE.Vector3 | null = null;

    if (mesh && hover.current.active && focus.current > FRONT && gl) {
      const rect = gl.domElement.getBoundingClientRect();
      const { x, y } = hover.current;
      if (rect.width > 0 && rect.height > 0 && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
        picker.ndc.set(((x - rect.left) / rect.width) * 2 - 1, -(((y - rect.top) / rect.height) * 2 - 1));
        // The body and the camera both moved this frame; pick where they are now, not where they were.
        camera.updateMatrixWorld();
        mesh.updateWorldMatrix(true, false);
        picker.raycaster.setFromCamera(picker.ndc, camera);
        const [first] = picker.raycaster.intersectObject(mesh, false);
        if (first) hit = mesh.worldToLocal(picker.hit.copy(first.point));
      }
    }

    if (!hit && state.exposure === 0) return;
    if (hit && !acquired.current) {
      acquired.current = true;
      setGeometry(acquireGrains());
    }

    stepBrush(state, hit, Math.min(delta, LONGEST_FRAME));

    // React Three Fiber gives each material its own uniform objects, so the solid and the grains are written
    // separately, each through its own material, rather than relying on both holding the same ones.
    const solid = material.current?.uniforms;
    const grains = grainMaterial.current?.uniforms;
    for (const target of [solid, grains]) {
      if (!target?.uBrush) continue;
      target.uBrush.value.copy(state.position);
      setUniform(target.uExposure, state.exposure);
    }
    if (grains?.uScale) {
      setUniform(grains.uScale, size.height * 0.5);
      setUniform(grains.uPixelRatio, gl?.getPixelRatio?.() ?? 1);
      setUniform(grains.uTime, solid?.uTime?.value ?? 0);
    }
    if (points.current) points.current.visible = state.exposure > 0;
  });

  if (!geometry) return null;
  return (
    <points ref={points} geometry={geometry} frustumCulled={false} renderOrder={1} dispose={null}>
      <shaderMaterial
        ref={grainMaterial}
        uniforms={grainUniforms}
        vertexShader={grainVertexShader}
        fragmentShader={grainFragmentShader}
        transparent
        depthWrite={false}
      />
    </points>
  );
}
