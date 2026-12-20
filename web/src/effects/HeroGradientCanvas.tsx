import { ShaderGradient, ShaderGradientCanvas } from "@shadergradient/react";
import { installShaderGradientCompat } from "./shaderChunkCompat";

installShaderGradientCompat();

/**
 * The animated hero background. Loaded on demand (see HeroGradient) so three.js and ShaderGradient never block the
 * first paint. "3d" lighting keeps it offline: the "env" light type downloads HDR maps from a third-party host,
 * which the site's Content-Security-Policy blocks and the plan forbids.
 */
export default function HeroGradientCanvas() {
  return (
    <ShaderGradientCanvas
      className="hero-gradient__canvas"
      pixelDensity={1}
      fov={45}
      pointerEvents="none"
      powerPreference="low-power"
      lazyLoad={false}
      style={{ position: "absolute", inset: 0 }}
    >
      <ShaderGradient
        control="props"
        type="plane"
        animate="on"
        uTime={0}
        uSpeed={0.12}
        uStrength={2.4}
        uDensity={1.3}
        uFrequency={5.5}
        uAmplitude={0}
        color1="#101a21"
        color2="#4b7480"
        color3="#d6c29c"
        reflection={0.08}
        brightness={1.1}
        lightType="3d"
        grain="off"
        cAzimuthAngle={180}
        cPolarAngle={90}
        cDistance={3.6}
        cameraZoom={1}
        positionX={-1.4}
        positionY={0}
        positionZ={0}
        rotationX={0}
        rotationY={10}
        rotationZ={50}
        enableTransition={false}
      />
    </ShaderGradientCanvas>
  );
}
