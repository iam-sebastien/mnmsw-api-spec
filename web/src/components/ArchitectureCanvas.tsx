import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { Group } from "three";
import {
  ARCHITECTURE_EDGES,
  ARCHITECTURE_LAYER_COLORS,
  ARCHITECTURE_NODES,
  type ArchitectureNodeId,
} from "./architectureModel";

interface ArchitectureCanvasProps {
  selected: ArchitectureNodeId;
  onSelect: (id: ArchitectureNodeId) => void;
}

function ArchitectureNetwork({ selected, onSelect }: ArchitectureCanvasProps) {
  const network = useRef<Group>(null);
  const positions = useMemo(() => new Map(ARCHITECTURE_NODES.map((node) => [node.id, node.position])), []);
  const edgeVertices = useMemo(() => new Float32Array(ARCHITECTURE_EDGES.flatMap((edge) => [
    ...positions.get(edge.from)!,
    ...positions.get(edge.to)!,
  ])), [positions]);

  useFrame((_, delta) => {
    if (network.current) network.current.rotation.y += delta * 0.018;
  });

  return (
    <group ref={network}>
      <lineSegments>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[edgeVertices, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#7c8a8d" transparent opacity={0.56} />
      </lineSegments>
      {ARCHITECTURE_EDGES.map((edge) => {
        const from = positions.get(edge.from)!;
        const to = positions.get(edge.to)!;
        const midpoint: [number, number, number] = [
          (from[0] + to[0]) / 2,
          (from[1] + to[1]) / 2,
          (from[2] + to[2]) / 2,
        ];
        const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
        const color = ARCHITECTURE_LAYER_COLORS[ARCHITECTURE_NODES.find((node) => node.id === edge.from)!.layer];
        return (
          <mesh key={`${edge.from}-${edge.to}`} position={midpoint} rotation={[0, 0, angle - Math.PI / 2]}>
            <coneGeometry args={[0.055, 0.14, 8]} />
            <meshBasicMaterial color={color} transparent opacity={0.78} />
          </mesh>
        );
      })}
      {ARCHITECTURE_NODES.map((node) => {
        const active = selected === node.id;
        const color = ARCHITECTURE_LAYER_COLORS[node.layer];
        return (
          <mesh
            key={node.id}
            name={node.id}
            position={node.position}
            onClick={(event) => {
              event.stopPropagation();
              onSelect(node.id);
            }}
          >
            <sphereGeometry args={[active ? 0.36 : 0.24, 24, 24]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={active ? 0.45 : 0.11}
              metalness={0.5}
              roughness={0.32}
            />
          </mesh>
        );
      })}
    </group>
  );
}

export default function ArchitectureCanvas(props: ArchitectureCanvasProps) {
  return (
    <Canvas
      className="architecture-canvas"
      style={{ position: "absolute", inset: 0 }}
      dpr={1}
      camera={{ position: [0, 0, 9], fov: 42 }}
      gl={{ alpha: true, antialias: false, powerPreference: "low-power" }}
    >
      <ambientLight intensity={0.82} />
      <pointLight position={[0, 3, 5]} intensity={1.7} color="#e9d8b8" />
      <ArchitectureNetwork {...props} />
    </Canvas>
  );
}
