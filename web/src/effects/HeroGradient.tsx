import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { webglAvailable } from "../hooks/useMotion";

const HeroGradientCanvas = lazy(() => import("./HeroGradientCanvas"));

interface HeroGradientProps {
  reducedMotion: boolean;
  className?: string;
}

/**
 * Decorative background behind the home hero. Every visitor gets the static CSS gradient first; the ShaderGradient
 * canvas replaces it only when WebGL is usable, motion is allowed, and the hero is on screen. Scrolling away unmounts
 * the canvas, so it costs nothing while the visitor reads the architecture explorer below it.
 */
export function HeroGradient({ reducedMotion, className }: HeroGradientProps) {
  const host = useRef<HTMLDivElement>(null);
  const supportsWebgl = useMemo(() => webglAvailable(), []);
  const animate = supportsWebgl && !reducedMotion;
  // Without IntersectionObserver there is no way to pause off screen, so the canvas simply stays mounted.
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === "undefined");

  useEffect(() => {
    if (!animate || !host.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.05 });
    observer.observe(host.current);
    return () => observer.disconnect();
  }, [animate]);

  return (
    <div ref={host} className={className ? `hero-gradient ${className}` : "hero-gradient"} aria-hidden="true" data-mode={animate ? "shader" : "static"}>
      {animate && visible && (
        <Suspense fallback={null}>
          <HeroGradientCanvas />
        </Suspense>
      )}
    </div>
  );
}
