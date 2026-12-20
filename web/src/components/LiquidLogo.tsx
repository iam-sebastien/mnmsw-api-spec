import { MeshGradient } from "@paper-design/shaders-react";

interface LiquidLogoProps {
  active?: boolean;
  reducedMotion?: boolean;
}

function webglAvailable(): boolean {
  return typeof window !== "undefined"
    && (typeof window.WebGLRenderingContext !== "undefined" || typeof window.WebGL2RenderingContext !== "undefined");
}

export function LiquidLogo({ active = false, reducedMotion = false }: LiquidLogoProps) {
  const animate = active && !reducedMotion && webglAvailable();

  return (
    <span className="brand-lockup" aria-label="Platform Engineering Lab">
      <span className="brand-mark" aria-hidden="true">
        {animate ? (
          <MeshGradient
            colors={["#d9c7a6", "#627f8b", "#17262e", "#ac9670"]}
            distortion={0.22}
            swirl={0.18}
            speed={0.035}
            style={{ width: 44, height: 44 }}
          />
        ) : (
          <svg viewBox="0 0 44 44" role="presentation">
            <path d="M8 32V12h5l9 12 9-12h5v20h-5V20l-9 11-9-11v12z" fill="currentColor" />
          </svg>
        )}
      </span>
      <span className="brand-name">Platform Engineering Lab</span>
    </span>
  );
}
