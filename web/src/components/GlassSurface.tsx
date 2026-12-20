import type { CSSProperties, PropsWithChildren } from "react";
import LiquidGlass from "liquid-glass-react";
import { webglAvailable } from "../hooks/useMotion";

interface GlassSurfaceProps extends PropsWithChildren {
  className?: string;
  style?: CSSProperties;
}

function supportsLiquidGlass(): boolean {
  if (typeof window === "undefined") return false;
  const browser = window.navigator.userAgent;
  const supportedBrowser = !/Firefox|Safari/i.test(browser) || /Chrome|Chromium|Edg/i.test(browser);
  return supportedBrowser && webglAvailable();
}

export function GlassSurface({ children, className = "", style }: GlassSurfaceProps) {
  const classes = `glass-surface ${className}`.trim();
  if (!supportsLiquidGlass()) return <div className={classes} style={style}>{children}</div>;

  return (
    <LiquidGlass
      className={classes}
      displacementScale={12}
      blurAmount={0.08}
      saturation={110}
      aberrationIntensity={0.5}
      elasticity={0.08}
      cornerRadius={18}
      padding="0"
      style={style}
    >
      {children}
    </LiquidGlass>
  );
}
