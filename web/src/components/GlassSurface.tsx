import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PropsWithChildren } from "react";
import LiquidGlass from "liquid-glass-react";
import { useReducedMotion, webglAvailable } from "../hooks/useMotion";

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

/**
 * A panel with the liquid-glass-react refraction behind its content.
 *
 * liquid-glass-react always positions its element at top/left 50% with translate(-50%, -50%), which is meant for a
 * floating element and pushes an in-flow panel off its grid cell. So the content stays in normal flow (and in the
 * accessibility tree exactly once), and the glass is a decorative layer centred behind it at the measured size.
 * Browsers without the SVG backdrop filter it needs (Firefox, Safari) or without WebGL get the plain CSS panel.
 */
export function GlassSurface({ children, className = "", style }: GlassSurfaceProps) {
  const classes = `glass-surface ${className}`.trim();
  const enabled = useMemo(() => supportsLiquidGlass(), []);
  const reducedMotion = useReducedMotion();
  const host = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const element = host.current;
    if (!enabled || !element) return;
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      setSize((current) => (current.width === width && current.height === height ? current : { width, height }));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [enabled]);

  if (!enabled) return <div className={classes} style={style}>{children}</div>;

  // liquid-glass-react sizes its highlight borders from one measurement at mount (and on window resize only), so it
  // mounts once the panel has a size and remounts when that size changes; otherwise the borders stay a sliver.
  const width = Math.round(size.width);
  const height = Math.round(size.height);

  return (
    <div ref={host} className={`${classes} glass-surface--liquid`} style={style}>
      <div className="glass-surface__layer" aria-hidden="true">
        {width > 0 && height > 0 && (
          <LiquidGlass
            key={`${width}x${height}`}
            displacementScale={12}
            blurAmount={0.08}
            saturation={110}
            aberrationIntensity={0.5}
            elasticity={reducedMotion ? 0 : 0.05}
            cornerRadius={14}
            padding="0"
            style={{ position: "absolute", top: "50%", left: "50%" }}
          >
            <div style={{ width, height }} />
          </LiquidGlass>
        )}
      </div>
      <div className="glass-surface__content">{children}</div>
    </div>
  );
}
