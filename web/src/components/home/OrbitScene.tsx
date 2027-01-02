import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import type { LayerLook } from "./layerLooks";
import { Dissolve, useHoverPointer } from "./OrbitDissolve";
import { BRUSH_RADIUS, type HoverPointer } from "./orbitBrush";
import { advanceMotion, createMotion, slotTransform, wrapOffset } from "./orbitMath";
import { atmosphereFragmentShader, atmosphereVertexShader, bodyFragmentShader, bodyVertexShader } from "./orbitShaders";

const LIGHT = new THREE.Vector3(-0.62, 0.5, 0.6).normalize();
/** On wide screens the orbit sits right of centre, so the copy on the left stays clear of the body at the front. */
const ORBIT_X = 1.9;

export interface OrbitSceneProps {
  looks: LayerLook[];
  position: number;
  drag: number;
  /** False while the hero is off screen: the scene stops rendering frames. */
  running: boolean;
  reducedMotion: boolean;
  /** Centre the orbit (narrower screens, where the copy sits above it). */
  centred?: boolean;
  onReady?: () => void;
}

/** The orbit of platform layers behind the home hero. Loaded lazily; the CSS orbit stands in until it is ready. */
export default function OrbitScene({ looks, position, drag, running, reducedMotion, centred = false, onReady }: OrbitSceneProps) {
  const frameloop = !running ? "never" : reducedMotion ? "demand" : "always";
  return (
    <Canvas
      className="orbit-canvas"
      frameloop={frameloop}
      dpr={[1, 1.75]}
      camera={{ position: [0, 0.4, 9.5], fov: 34, near: 0.1, far: 240 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={() => onReady?.()}
    >
      <ambientLight intensity={0.22} />
      <directionalLight position={[-6, 5, 6]} intensity={2.3} color="#f3e9d6" />
      <directionalLight position={[6, -2, -4]} intensity={0.55} color="#8ea6c2" />
      <Starfield reducedMotion={reducedMotion} />
      <Orbit looks={looks} position={position} drag={drag} reducedMotion={reducedMotion} centreX={centred ? 0 : ORBIT_X} />
    </Canvas>
  );
}

function Orbit({ looks, position, drag, reducedMotion, centreX }: {
  looks: LayerLook[];
  position: number;
  drag: number;
  reducedMotion: boolean;
  centreX: number;
}) {
  const bodies = useRef<(THREE.Group | null)[]>([]);
  const motion = useRef(createMotion(position));
  const invalidate = useThree((state) => state.invalidate);
  // With reduced motion the bodies stay intact: nothing brushes them.
  const hover = useHoverPointer(!reducedMotion);

  // With reduced motion the scene renders on demand: one frame per change.
  useEffect(() => invalidate(), [position, drag, invalidate]);

  useFrame(({ clock, pointer, camera, size }, delta) => {
    const m = motion.current;
    if (reducedMotion) {
      m.current = position + drag;
      m.to = position;
    } else {
      advanceMotion(m, position, drag, clock.elapsedTime);
    }
    bodies.current.forEach((group, index) => {
      if (!group) return;
      const slot = slotTransform(wrapOffset(index, m.current, looks.length), looks.length);
      group.position.set(slot.x + centreX, slot.y, slot.z);
      group.scale.setScalar(slot.scale);
      group.userData.focus = slot.focus;
    });
    if (!reducedMotion) {
      // The camera leans into the turn and follows the pointer a little.
      const travel = m.to - m.current;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, pointer.x * 0.3 - travel * 0.35, 2.5, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 0.4 + pointer.y * 0.18, 2.5, delta);
    }
    // A narrow canvas (a phone's stage) pulls the camera back so the neighbours stay in frame.
    camera.position.z = 9.5 * Math.min(1.6, Math.max(1, 1.25 / (size.width / Math.max(1, size.height))));
    camera.lookAt(centreX * 0.4, -0.35, -3);
  });

  return (
    <>
      {looks.map((look, index) => (
        <Body key={index} look={look} reducedMotion={reducedMotion} hover={hover} register={(group) => { bodies.current[index] = group; }} />
      ))}
    </>
  );
}

function Body({ look, reducedMotion, hover, register }: {
  look: LayerLook;
  reducedMotion: boolean;
  hover: MutableRefObject<HoverPointer>;
  register: (group: THREE.Group | null) => void;
}) {
  const group = useRef<THREE.Group | null>(null);
  const surface = useRef<THREE.Mesh>(null);
  const surfaceMaterial = useRef<THREE.ShaderMaterial>(null);
  const atmosphereMaterial = useRef<THREE.ShaderMaterial>(null);
  const focus = useRef(0);
  const uniforms = useMemo(() => ({
    uBase: { value: new THREE.Color(look.base) },
    uShade: { value: new THREE.Color(look.shade) },
    uRim: { value: new THREE.Color(look.rim) },
    uLight: { value: LIGHT },
    uBands: { value: look.bands },
    uWarp: { value: look.warp },
    uFocus: { value: 0 },
    uTime: { value: 0 },
    // The pointer's brush, in the body's own coordinates; exposure 0 means the surface is untouched.
    uBrush: { value: new THREE.Vector3(0, 9, 0) },
    uBrushRadius: { value: BRUSH_RADIUS },
    uExposure: { value: 0 },
  }), [look]);
  const atmosphere = useMemo(() => ({ uRim: { value: new THREE.Color(look.rim) }, uStrength: { value: 0.2 } }), [look]);

  useFrame(({ clock }, delta) => {
    focus.current = group.current?.userData.focus ?? 0;
    const body = surfaceMaterial.current?.uniforms;
    const shell = atmosphereMaterial.current?.uniforms;
    if (body) body.uFocus.value = focus.current;
    if (shell) shell.uStrength.value = 0.14 + 0.4 * focus.current;
    if (reducedMotion) return;
    if (body) body.uTime.value = clock.elapsedTime;
    if (surface.current) surface.current.rotation.y += delta * (0.025 + 0.05 * focus.current);
  });

  return (
    <group ref={(value) => { group.current = value; register(value); }}>
      <mesh ref={surface} rotation={[0.18, 0, 0.08]}>
        <sphereGeometry args={[1, 96, 64]} />
        <shaderMaterial ref={surfaceMaterial} uniforms={uniforms} vertexShader={bodyVertexShader} fragmentShader={bodyFragmentShader} />
        {!reducedMotion && <Dissolve surface={surface} material={surfaceMaterial} uniforms={uniforms} focus={focus} hover={hover} />}
      </mesh>
      <mesh scale={1.075}>
        <sphereGeometry args={[1, 64, 48]} />
        <shaderMaterial
          ref={atmosphereMaterial}
          uniforms={atmosphere}
          vertexShader={atmosphereVertexShader}
          fragmentShader={atmosphereFragmentShader}
          side={THREE.BackSide}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <Accent kind={look.accent} focus={focus} reducedMotion={reducedMotion} />
    </group>
  );
}

type AccentProps = { focus: MutableRefObject<number>; reducedMotion: boolean };

function Accent({ kind, ...props }: AccentProps & { kind: LayerLook["accent"] }) {
  if (kind === "nodes") return <Nodes {...props} />;
  if (kind === "ring") return <DeliveryRing {...props} />;
  if (kind === "cage") return <Cage {...props} />;
  if (kind === "stream") return <Stream {...props} />;
  if (kind === "pulse") return <Pulse {...props} />;
  return null;
}

/** Seven satellites for the seven nodes: three control-plane nodes close in, four workers further out. */
const NODE_ORBITS = [
  { count: 3, radius: 1.5, size: 0.065, tilt: 0.42, speed: 0.22 },
  { count: 4, radius: 1.95, size: 0.048, tilt: -0.24, speed: 0.14 },
];

function Nodes({ reducedMotion }: AccentProps) {
  const rings = useRef<(THREE.Group | null)[]>([]);
  useFrame((_, delta) => {
    if (reducedMotion) return;
    rings.current.forEach((ring, index) => { if (ring) ring.rotation.y += delta * NODE_ORBITS[index].speed; });
  });
  return (
    <>
      {NODE_ORBITS.map((orbit, index) => (
        <group key={index} rotation={[orbit.tilt, 0, 0]}>
          <group ref={(value) => { rings.current[index] = value; }}>
            {Array.from({ length: orbit.count }, (_, node) => {
              const angle = (node / orbit.count) * Math.PI * 2 + index * 0.4;
              return (
                <mesh key={node} position={[Math.cos(angle) * orbit.radius, 0, Math.sin(angle) * orbit.radius]}>
                  <sphereGeometry args={[orbit.size, 20, 14]} />
                  <meshStandardMaterial color="#e7e2d7" roughness={0.65} />
                </mesh>
              );
            })}
          </group>
        </group>
      ))}
    </>
  );
}

/** The delivery loop: a ring, and one bead (the image digest) travelling round it. */
function DeliveryRing({ reducedMotion }: AccentProps) {
  const bead = useRef<THREE.Mesh>(null);
  const angle = useRef(0.6);
  useFrame((_, delta) => {
    if (!reducedMotion) angle.current += delta * 0.35;
    bead.current?.position.set(Math.cos(angle.current) * 1.74, Math.sin(angle.current) * 1.74, 0);
  });
  return (
    <group rotation={[1.2, 0, 0.32]}>
      {[[1.42, 1.6, 0.16], [1.66, 1.9, 0.26], [1.94, 1.99, 0.12]].map(([inner, outer, opacity]) => (
        <mesh key={inner}>
          <ringGeometry args={[inner, outer, 160, 1]} />
          <meshBasicMaterial color="#e8d8b6" transparent opacity={opacity} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      ))}
      <mesh ref={bead}>
        <sphereGeometry args={[0.05, 16, 12]} />
        <meshBasicMaterial color="#f6e9cc" />
      </mesh>
    </group>
  );
}

/** The admission boundary: a faint cage the artifact has to pass. */
function Cage({ reducedMotion }: AccentProps) {
  const lines = useRef<THREE.LineSegments>(null);
  const geometry = useMemo(() => {
    const solid = new THREE.IcosahedronGeometry(1.34, 1);
    const edges = new THREE.EdgesGeometry(solid);
    solid.dispose();
    return edges;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame((_, delta) => {
    if (reducedMotion || !lines.current) return;
    lines.current.rotation.y -= delta * 0.05;
    lines.current.rotation.x += delta * 0.012;
  });
  return (
    <lineSegments ref={lines} geometry={geometry}>
      <lineBasicMaterial color="#e5eaee" transparent opacity={0.2} depthWrite={false} />
    </lineSegments>
  );
}

/** Traffic: a stream of points circling the body. */
function Stream({ reducedMotion }: AccentProps) {
  const points = useRef<THREE.Points>(null);
  const geometry = useMemo(() => {
    const count = 140;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const radius = 1.6 + (i % 3) * 0.06;
      positions.set([Math.cos(angle) * radius, Math.sin(angle * 5) * 0.025, Math.sin(angle) * radius], i * 3);
    }
    const value = new THREE.BufferGeometry();
    value.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return value;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame((_, delta) => {
    if (!reducedMotion && points.current) points.current.rotation.y += delta * 0.3;
  });
  return (
    <group rotation={[0.35, 0, -0.2]}>
      <points ref={points} geometry={geometry}>
        <pointsMaterial color="#a9c4e2" size={0.06} sizeAttenuation transparent opacity={0.7} depthWrite={false} />
      </points>
    </group>
  );
}

/** Signals: a slow ping that widens and fades, stronger on the layer at the front. */
function Pulse({ focus, reducedMotion }: AccentProps) {
  const ring = useRef<THREE.Mesh>(null);
  const material = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    const t = reducedMotion ? 0.3 : (clock.elapsedTime % 3.6) / 3.6;
    ring.current?.scale.setScalar(1.12 + t * 0.9);
    if (material.current) material.current.opacity = 0.34 * (1 - t) * (0.3 + 0.7 * focus.current);
  });
  return (
    <mesh ref={ring} rotation={[1.35, 0, 0.2]}>
      <ringGeometry args={[0.985, 1, 160]} />
      <meshBasicMaterial ref={material} color="#b4dcd5" transparent opacity={0.3} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  );
}

/** Deterministic, so the sky is the same on every visit. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function Starfield({ reducedMotion }: { reducedMotion: boolean }) {
  const points = useRef<THREE.Points>(null);
  const geometry = useMemo(() => {
    const random = seeded(7);
    const count = 1500;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const u = random() * 2 - 1;
      const theta = random() * Math.PI * 2;
      const radius = 45 + random() * 70;
      const ring = Math.sqrt(1 - u * u);
      positions.set([ring * Math.cos(theta) * radius, u * radius * 0.7, -Math.abs(ring * Math.sin(theta) * radius) - 8], i * 3);
      const brightness = 0.35 + random() ** 3 * 0.65;
      const warm = random() < 0.15;
      colors.set(warm ? [brightness, brightness * 0.93, brightness * 0.82] : [brightness * 0.92, brightness * 0.95, brightness], i * 3);
    }
    const value = new THREE.BufferGeometry();
    value.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    value.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return value;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame((_, delta) => {
    if (!reducedMotion && points.current) points.current.rotation.y += delta * 0.0025;
  });
  return (
    <points ref={points} geometry={geometry}>
      <pointsMaterial size={0.22} sizeAttenuation vertexColors transparent opacity={0.85} depthWrite={false} />
    </points>
  );
}
