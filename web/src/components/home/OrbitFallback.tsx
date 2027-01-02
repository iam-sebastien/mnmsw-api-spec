import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { LayerLook } from "./layerLooks";
import { advanceMotion, createMotion, slotTransform, wrapOffset } from "./orbitMath";

/**
 * The orbit's position over time for the CSS fallback: the same easing as the WebGL scene, driven by
 * requestAnimationFrame only while something is moving. Without animation it is simply the target.
 */
export function useOrbitPosition(target: number, drag: number, animate: boolean): number {
  const [shown, setShown] = useState(target + drag);
  const motion = useRef(createMotion(target));
  const latest = useRef({ target, drag });
  const frame = useRef(0);

  useEffect(() => {
    latest.current = { target, drag };
    // While not animating, keep the tween where the orbit is, so a later animation starts from the right place.
    if (!animate) motion.current = createMotion(target);
    if (!animate || frame.current) return;
    const step = (now: number) => {
      const moving = advanceMotion(motion.current, latest.current.target, latest.current.drag, now / 1000);
      setShown(motion.current.current);
      frame.current = moving ? requestAnimationFrame(step) : 0;
    };
    frame.current = requestAnimationFrame(step);
  }, [target, drag, animate]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  return animate ? shown : target + drag;
}

interface OrbitFallbackProps {
  looks: LayerLook[];
  position: number;
  hidden?: boolean;
}

/**
 * The orbit drawn with CSS: shaded discs on the same path as the 3D bodies. It is what small screens, low-power
 * devices and browsers without WebGL get, and what everyone sees while the 3D scene loads.
 */
export function OrbitFallback({ looks, position, hidden = false }: OrbitFallbackProps) {
  return (
    <div className={`orbit-fallback${hidden ? " is-hidden" : ""}`} aria-hidden="true">
      {looks.map((look, index) => {
        const slot = slotTransform(wrapOffset(index, position, looks.length), looks.length);
        const style = {
          "--orb-base": look.base,
          "--orb-shade": look.shade,
          "--orb-rim": look.rim,
          "--orb-bands": look.bands,
          transform: `translate(-50%, -50%) translate(calc(${slot.x.toFixed(3)} * var(--orbit-x)), calc(${(-slot.y).toFixed(3)} * var(--orbit-y))) scale(${(slot.scale / 2.25).toFixed(4)})`,
          zIndex: Math.round(slot.depth * 100),
          opacity: (0.35 + 0.65 * slot.depth).toFixed(3),
        } as CSSProperties;
        return <span key={index} className={`orbit-orb orbit-orb--${look.accent}`} style={style} />;
      })}
    </div>
  );
}
