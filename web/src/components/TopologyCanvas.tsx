import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { ShaderGradient, ShaderGradientCanvas } from "@shadergradient/react";
import type { Group } from "three";
import type { ClusterNode } from "./ClusterTopology";

interface TopologyCanvasProps {
  nodes: ClusterNode[];
  selected: string | null;
  onSelect: (name: string) => void;
}

function OrbitNodes({ nodes, selected, onSelect }: TopologyCanvasProps) {
  const orbit = useRef<Group>(null);
  const positions = useMemo(() => nodes.map((_, index) => {
    const angle = (index / Math.max(nodes.length, 1)) * Math.PI * 2;
    const radius = 2.4 + (index % 2) * 0.45;
    return [Math.sin(angle) * radius, Math.cos(angle) * radius * 0.55, Math.sin(angle * 2) * 0.6] as [number, number, number];
  }), [nodes]);

  useFrame((_, delta) => {
    if (orbit.current) orbit.current.rotation.y += delta * 0.025;
  });

  return (
    <group ref={orbit}>
      {nodes.map((node, index) => {
        const active = selected === node.name;
        return (
          <mesh key={node.name} position={positions[index]} onClick={() => onSelect(node.name)}>
            <sphereGeometry args={[active ? 0.31 : 0.2, 24, 24]} />
            <meshStandardMaterial
              color={node.ready ? "#d8c7a6" : "#a46672"}
              emissive={node.ready ? "#76654b" : "#4e1823"}
              emissiveIntensity={active ? 0.6 : 0.18}
              metalness={0.62}
              roughness={0.28}
            />
          </mesh>
        );
      })}
    </group>
  );
}

export default function TopologyCanvas(props: TopologyCanvasProps) {
  return (
    <ShaderGradientCanvas
      className="topology-renderer"
      style={{ position: "absolute", inset: 0 }}
      pixelDensity={1}
      fov={42}
      lazyLoad
      rootMargin="160px"
      powerPreference="low-power"
    >
      <ShaderGradient
        type="plane"
        animate="on"
        uSpeed={0.06}
        uStrength={1.1}
        uDensity={1.2}
        uFrequency={1.4}
        color1="#071019"
        color2="#17232b"
        color3="#352f26"
        positionZ={-5}
        cDistance={12}
        cPolarAngle={90}
        cAzimuthAngle={180}
        brightness={0.22}
        grain="off"
        control="props"
      />
      <ambientLight intensity={0.75} />
      <pointLight position={[4, 5, 5]} intensity={1.8} color="#e9d8b8" />
      <OrbitNodes {...props} />
    </ShaderGradientCanvas>
  );
}
