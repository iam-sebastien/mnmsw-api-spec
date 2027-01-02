import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { TONE_COLOUR, toneOf, type ClusterLayout } from "./clusterLayout";

interface SceneProps {
  layout: ClusterLayout;
  active: number | null;
  onHover: (index: number | null) => void;
  onSelect: (index: number) => void;
  reduced: boolean;
  /** One element per project, moved over its centre each frame so the names follow the turning cloud. */
  labels: RefObject<(HTMLElement | null)[]>;
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** How far the cloud reaches sideways (any turn) and up and down, so the camera can stand back just far enough. */
export function extentsOf(layout: ClusterLayout): { across: number; up: number; depth: number } {
  const across = Math.max(2, ...layout.points.map((point) => Math.hypot(point.position[0], point.position[2]))) + 0.5;
  const up = Math.max(1.6, ...layout.points.map((point) => Math.hypot(point.position[1], point.position[2] * 0.45))) + 0.5;
  return { across, up, depth: across };
}

const HALF_FOV = Math.tan((38 / 2) * (Math.PI / 180));

/** The most the cloud can be tipped towards or away from the viewer, in radians. */
const MAX_TILT = 0.3;

/**
 * The camera distance that keeps every point in frame at the given turn (about the vertical) and tip (towards the
 * viewer). A point that swings towards the camera is nearer and so looks larger, which is why it is measured point by
 * point, after the turn, and not from a flat outline.
 */
export function fitDistance(layout: ClusterLayout, aspect: number, turn = 0, tip = 0): number {
  const [cosT, sinT, cosP, sinP] = [Math.cos(turn), Math.sin(turn), Math.cos(tip), Math.sin(tip)];
  let distance = 4;
  for (const point of layout.points) {
    const [x, y, z] = point.position;
    const sideways = x * cosT + z * sinT;
    const depth = -x * sinT + z * cosT;
    const up = y * cosP - depth * sinP + Math.sign(y * cosP - depth * sinP) * 0.45;
    const near = y * sinP + depth * cosP + 0.45;
    distance = Math.max(distance, near + Math.abs(up) / HALF_FOV, near + (Math.abs(sideways) + 0.45) / (HALF_FOV * Math.max(0.5, aspect)));
  }
  return distance * 1.04;
}

function Cloud({ layout, active, onHover, onSelect, reduced, labels }: SceneProps) {
  const { points, groups } = layout;
  const reach = extentsOf(layout).depth;
  const group = useRef<THREE.Group>(null);
  const core = useRef<THREE.InstancedMesh>(null);
  const halo = useRef<THREE.InstancedMesh>(null);
  const { gl, camera, size } = useThree();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const probe = useMemo(() => new THREE.Vector3(), []);
  const scales = useRef<number[]>([]);
  const spin = useRef({ x: 0.28, y: 0.4, vx: 0, vy: 0, down: false, lastX: 0, lastY: 0, moved: 0, over: false});

  const lines = useMemo(() => {
    const array = new Float32Array(points.length * 6);
    points.forEach((point, i) => array.set([...point.anchor, ...point.position], i * 6));
    return array;
  }, [points]);

  useLayoutEffect(() => {
    const colour = new THREE.Color();
    points.forEach((point, i) => {
      colour.set(TONE_COLOUR[toneOf(point.health)]);
      core.current?.setColorAt(i, colour);
      halo.current?.setColorAt(i, colour);
    });
    for (const mesh of [core.current, halo.current]) if (mesh?.instanceColor) mesh.instanceColor.needsUpdate = true;
    scales.current = points.map(() => 1);
  }, [points]);

  // Drag to turn it. A short drag is a click, a long one is not.
  useEffect(() => {
    const element = gl.domElement;
    const state = spin.current;
    const down = (event: PointerEvent) => {
      state.down = true;
      state.moved = 0;
      state.lastX = event.clientX;
      state.lastY = event.clientY;
      element.setPointerCapture?.(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      if (!state.down) return;
      const dx = event.clientX - state.lastX;
      const dy = event.clientY - state.lastY;
      state.lastX = event.clientX;
      state.lastY = event.clientY;
      state.moved += Math.abs(dx) + Math.abs(dy);
      state.vy = dx * 0.0045;
      state.vx = dy * 0.0045;
      state.y += state.vy;
      state.x = clamp(state.x + state.vx, -MAX_TILT, MAX_TILT);
    };
    const up = (event: PointerEvent) => {
      state.down = false;
      element.releasePointerCapture?.(event.pointerId);
    };
    // The cloud holds still while the pointer is over it, so a point can be aimed at.
    const enter = () => { state.over = true; };
    const leave = () => { state.over = false; };
    element.addEventListener("pointerenter", enter);
    element.addEventListener("pointerleave", leave);
    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", up);
    element.addEventListener("pointercancel", up);
    return () => {
      element.removeEventListener("pointerenter", enter);
      element.removeEventListener("pointerleave", leave);
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", up);
      element.removeEventListener("pointercancel", up);
    };
  }, [gl]);

  useFrame((frame, delta) => {
    const state = spin.current;
    if (!state.down) {
      state.y += (reduced || state.over || active != null ? 0 : 0.07 * delta) + state.vy;
      state.x = clamp(state.x + state.vx, -MAX_TILT, MAX_TILT);
      state.vx *= 0.93;
      state.vy *= 0.93;
    }
    const turning = group.current;
    if (!turning || !core.current || !halo.current) return;
    const distance = fitDistance(layout, size.width / Math.max(1, size.height), state.y, state.x);
    const eye = frame.camera.position;
    if (Math.abs(eye.z - distance) > 0.01) eye.z += (distance - eye.z) * Math.min(1, delta * 6);
    turning.rotation.set(state.x, state.y, 0);

    const time = frame.clock.elapsedTime;
    points.forEach((point, i) => {
      const target = i === active ? 2.2 : 1;
      const current = scales.current[i] ?? 1;
      const scale = current + (target - current) * Math.min(1, delta * 10);
      scales.current[i] = scale;
      dummy.position.set(...point.position);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      core.current?.setMatrixAt(i, dummy.matrix);
      // A glow around each point; one that is out of sync breathes.
      const glow = point.sync === "OutOfSync" ? 3 + Math.sin(time * 2.4 + i) * 0.7 : 1.9;
      dummy.scale.setScalar(scale * glow);
      dummy.updateMatrix();
      halo.current?.setMatrixAt(i, dummy.matrix);
    });
    core.current.instanceMatrix.needsUpdate = true;
    halo.current.instanceMatrix.needsUpdate = true;

    turning.updateWorldMatrix(true, false);
    groups.forEach((entry, i) => {
      const element = labels.current?.[i];
      if (!element) return;
      probe.set(...entry.centre).applyMatrix4(turning.matrixWorld);
      const depth = clamp((probe.z + reach) / (2 * reach), 0, 1);
      probe.project(camera);
      element.style.transform = `translate(-50%, -50%) translate(${(probe.x * 0.5 + 0.5) * size.width}px, ${(-probe.y * 0.5 + 0.5) * size.height}px)`;
      element.style.opacity = String(0.3 + 0.7 * depth);
    });
  });

  const handlers = {
    onPointerMove: (event: { stopPropagation: () => void; instanceId?: number }) => {
      event.stopPropagation();
      onHover(event.instanceId ?? null);
    },
    onPointerOut: () => onHover(null),
    onClick: (event: { stopPropagation: () => void; instanceId?: number }) => {
      event.stopPropagation();
      if (spin.current.moved < 6 && event.instanceId != null) onSelect(event.instanceId);
    },
  };

  return (
    <group ref={group}>
      <lineSegments>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[lines, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#9fb5c5" transparent opacity={0.16} depthWrite={false} />
      </lineSegments>
      <instancedMesh ref={halo} args={[undefined, undefined, points.length]} frustumCulled={false}>
        <sphereGeometry args={[0.17, 14, 10]} />
        <meshBasicMaterial transparent opacity={0.13} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={core} args={[undefined, undefined, points.length]} frustumCulled={false} {...handlers}>
        <sphereGeometry args={[0.17, 20, 14]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

export default function LiveClusterScene(props: SceneProps) {
  return (
    <Canvas
      className="live__canvas"
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, fitDistance(props.layout, 2.4)], fov: 38 }}
      gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
    >
      <Cloud {...props} />
    </Canvas>
  );
}
