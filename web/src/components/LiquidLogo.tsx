import { useMemo, useState } from "react";
import { webgl2Available } from "../hooks/useMotion";
import { LiquidMetalCanvas } from "../effects/liquid-logo/LiquidMetalCanvas";
import { BRAND_MARK_PATH } from "../effects/liquid-logo/heightMap";

/**
 * Motion that starts on its own and lasts more than five seconds needs a way to stop it (WCAG 2.2.2), so the mark
 * plays for under five seconds, then holds still until pointed at or focused.
 */
const PLAY_FOR_MS = 4800;

interface BrandMarkProps {
  /** Render the liquid-metal effect. Callers turn it off where another WebGL scene is already on screen. */
  live?: boolean;
  reducedMotion?: boolean;
  size?: number;
  className?: string;
}

/**
 * The brand "M" in liquid metal (the shader ported from paper-design/liquid-logo). It plays briefly, then holds
 * still until pointed at or focused. With reduced motion it is a still frame; without WebGL2, or when the shader fails, it is the plain SVG mark.
 */
export function BrandMark({ live = false, reducedMotion = false, size = 44, className = "brand-mark" }: BrandMarkProps) {
  const supported = useMemo(() => live && webgl2Available(), [live]);
  const [failed, setFailed] = useState(false);
  // Height-map resolution and bevel follow the rendered size; the upstream demo used 1000px and 300 iterations.
  const textureSize = Math.min(288, Math.max(128, Math.round(size * 1.3)));
  const iterations = Math.round(48 * (textureSize / 160) ** 2);

  return (
    <span className={className} aria-hidden="true" data-mode={supported && !failed ? "liquid" : "static"}>
      {supported && !failed ? (
        <LiquidMetalCanvas
          size={size}
          textureSize={textureSize}
          iterations={iterations}
          animate={!reducedMotion}
          playForMs={PLAY_FOR_MS}
          onUnavailable={() => setFailed(true)}
        />
      ) : (
        <svg viewBox="0 0 64 64" role="presentation">
          <path d={BRAND_MARK_PATH} fill="currentColor" />
        </svg>
      )}
    </span>
  );
}

interface LiquidLogoProps {
  active?: boolean;
  reducedMotion?: boolean;
}

export function LiquidLogo({ active = false, reducedMotion = false }: LiquidLogoProps) {
  return (
    <span className="brand-lockup" aria-label="Platform Engineering Lab">
      <BrandMark live={active} reducedMotion={reducedMotion} size={34} />
      <span className="brand-name">Platform Engineering Lab</span>
    </span>
  );
}
