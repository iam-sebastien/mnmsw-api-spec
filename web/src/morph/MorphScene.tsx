import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { ClusterLayout } from "@/components/live/clusterLayout";
import type { MorphBus } from "./bus";
import { buildModel, NODE_RADIUS, type MorphModel } from "./morphGeometry";
import { fitDistance, frontAt, sheetShow, TIP, turnAt } from "./morphMath";
import { DOT_FRAGMENT, DOT_VERTEX, HALO_FRAGMENT, SHEET_FRAGMENT, SHEET_VERTEX, SOLID_FRAGMENT, SOLID_VERTEX, WIRE_FRAGMENT, WIRE_VERTEX } from "./morphShaders";
import { useContextLoss } from "./useContextLoss";

interface SceneProps {
  layout: ClusterLayout;
  bus: MorphBus;
  /** The graphics context was taken away; the page falls back to its list. */
  onLost: () => void;
}

type Uniforms = Record<"uFront" | "uPx" | "uShow", { value: number }>;

/** Writes one frame's numbers into the shared uniforms; every layer reads them. */
function drive(uniforms: Uniforms, progress: number, model: MorphModel, pixelRatio: number): number {
  const front = frontAt(progress, model.span);
  uniforms.uFront.value = front;
  uniforms.uShow.value = sheetShow(progress);
  uniforms.uPx.value = pixelRatio;
  return front;
}

const HALO_SCALE = 1.9;

/** The cloud, drawn only when the page says the number moved (frameloop "demand"): while nobody scrolls, nothing is drawn. */
function Cloud({ layout, bus }: Pick<SceneProps, "layout" | "bus">) {
  const model = useMemo(() => buildModel(layout), [layout]);
  const { size, invalidate, gl } = useThree();
  const group = useRef<THREE.Group>(null);
  const solid = useRef<THREE.InstancedMesh>(null);
  const halo = useRef<THREE.InstancedMesh>(null);
  const sheet = useRef<THREE.Mesh>(null);

  // One set of numbers shared by every layer, so one write moves them all.
  const uniforms = useMemo(() => ({ uFront: { value: -99 }, uPx: { value: 1 }, uShow: { value: 0 } }), []);

  const parts = useMemo(() => {
    const ball = new THREE.IcosahedronGeometry(NODE_RADIUS, 1);
    ball.setAttribute("aTone", new THREE.InstancedBufferAttribute(model.tones, 3));
    const wire = new THREE.BufferGeometry();
    wire.setAttribute("position", new THREE.BufferAttribute(model.positions, 3));
    wire.setAttribute("aKind", new THREE.BufferAttribute(model.kinds, 1));
    const dots = new THREE.BufferGeometry();
    dots.setAttribute("position", new THREE.BufferAttribute(model.centres, 3));
    const plane = new THREE.PlaneGeometry(1, 1);

    const make = (vertexShader: string, fragmentShader: string, extra: THREE.ShaderMaterialParameters = {}) =>
      new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, ...extra });
    return {
      ball,
      wire,
      dots,
      plane,
      solidMaterial: make(SOLID_VERTEX, SOLID_FRAGMENT),
      haloMaterial: make(SOLID_VERTEX, HALO_FRAGMENT, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      wireMaterial: make(WIRE_VERTEX, WIRE_FRAGMENT, { transparent: true, depthWrite: false }),
      dotMaterial: make(DOT_VERTEX, DOT_FRAGMENT),
      sheetMaterial: make(SHEET_VERTEX, SHEET_FRAGMENT, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
    };
  }, [model, uniforms]);

  useEffect(() => () => {
    for (const part of Object.values(parts)) part.dispose();
  }, [parts]);

  // Where every point stands, set once: the cloud does not move inside itself, it only turns.
  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    layout.points.forEach((point, i) => {
      dummy.position.set(...point.position);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      solid.current?.setMatrixAt(i, dummy.matrix);
      dummy.scale.setScalar(HALO_SCALE);
      dummy.updateMatrix();
      halo.current?.setMatrixAt(i, dummy.matrix);
    });
    for (const mesh of [solid.current, halo.current]) if (mesh) mesh.instanceMatrix.needsUpdate = true;
    // The sheet is as big as the cloud and no bigger: a larger one would only be cut off by the edge of the picture.
    sheet.current?.scale.set(model.reach.z * 1.7, model.reach.y * 1.7, 1);
    invalidate();
  }, [layout, model, invalidate]);

  useEffect(() => {
    const detach = bus.attach(invalidate);
    invalidate();
    return detach;
  }, [bus, invalidate]);

  // The camera stands where the cloud fits at every turn it will make.
  const aspect = size.width / Math.max(1, size.height);
  const distance = useMemo(() => Math.max(...[0, 0.5, 1].map((p) => fitDistance(model.shells, aspect, turnAt(p), TIP))), [model, aspect]);

  useFrame((frame) => {
    const progress = bus.progress();
    const front = drive(uniforms, progress, model, gl.getPixelRatio());
    group.current?.rotation.set(TIP, turnAt(progress), 0);
    if (sheet.current) sheet.current.position.x = front;
    frame.camera.position.z = distance;
  });

  const count = layout.points.length;
  return (
    <group ref={group}>
      <instancedMesh ref={halo} args={[parts.ball, parts.haloMaterial, count]} frustumCulled={false} />
      <instancedMesh ref={solid} args={[parts.ball, parts.solidMaterial, count]} frustumCulled={false} />
      <lineSegments args={[parts.wire, parts.wireMaterial]} frustumCulled={false} />
      <points args={[parts.dots, parts.dotMaterial]} frustumCulled={false} />
      <mesh ref={sheet} args={[parts.plane, parts.sheetMaterial]} rotation={[0, Math.PI / 2, 0]} frustumCulled={false} />
    </group>
  );
}

/** Listens for the context being taken away for as long as the scene is mounted, and no longer (useContextLoss.ts). */
function ContextWatch({ onLost }: { onLost: () => void }) {
  const canvas = useThree((state) => state.gl.domElement);
  useContextLoss(canvas, onLost);
  return null;
}

export default function MorphScene({ layout, bus, onLost }: SceneProps) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 12], fov: 38 }}
      gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
      style={{ pointerEvents: "none" }}
      onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
    >
      <ContextWatch onLost={onLost} />
      <Cloud layout={layout} bus={bus} />
    </Canvas>
  );
}
