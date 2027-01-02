import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode, type WheelEvent } from "react";
import { GlassSurface } from "@/components/GlassSurface";
import { AnimatedBackground } from "@/components/ui/animated-background";
import { TextureButton } from "@/components/ui/texture-button";
import { LAYERS } from "@/content/layers";
import { PORTFOLIO_PROFILE } from "@/content/profile";
import { webglAvailable } from "@/hooks/useMotion";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { LAYER_LOOKS } from "./layerLooks";
import { OrbitFallback, useOrbitPosition } from "./OrbitFallback";
import { mod, nearestPosition } from "./orbitMath";

const OrbitScene = lazy(() => import("./OrbitScene"));

const COUNT = LAYERS.length;
const LOOKS = LAYERS.map((layer) => LAYER_LOOKS[layer.id]);
/** A drag of this share of the stage width turns the orbit by one layer. */
const DRAG_WIDTH = 0.3;
const WHEEL_COOLDOWN_MS = 700;

/** If the WebGL scene cannot start, the CSS orbit stays. */
class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function isTyping(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  return Boolean(element && (element.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(element.tagName)));
}

const pad = (value: number) => String(value).padStart(2, "0");

/**
 * The home hero: the platform's six layers on an orbit. Arrows, the layer names, the keyboard's arrow keys, a drag or
 * swipe, and a sideways trackpad scroll all turn it. The bodies are a WebGL scene where the device can afford one and
 * CSS everywhere else; with reduced motion the orbit changes without travelling.
 */
export function LayerCarousel({ reducedMotion, embedded = false }: { reducedMotion: boolean; embedded?: boolean }) {
  const [position, setPosition] = useState(0);
  const [drag, setDrag] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);
  const [inView, setInView] = useState(true);
  const supports3d = useMemo(() => webglAvailable(), []);
  const centred = useMediaQuery("(max-width: 1023px)");
  const section = useRef<HTMLElement>(null);
  const index = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ id: number; x: number; y: number; width: number; horizontal: boolean | null } | null>(null);
  const lastWheel = useRef(0);

  const selected = mod(position, COUNT);
  const layer = LAYERS[selected];
  const showScene = supports3d && !sceneFailed;
  const fallbackPosition = useOrbitPosition(position, drag, !reducedMotion && !sceneReady);

  const turn = useCallback((steps: number) => setPosition((current) => current + steps), []);
  const choose = useCallback((index: number) => setPosition((current) => nearestPosition(current, index, COUNT)), []);

  // Where the index row scrolls (phones), keep the current layer's name in view.
  useEffect(() => {
    const row = index.current;
    const button = row?.children[selected] as HTMLElement | undefined;
    if (!row || !button || row.scrollWidth <= row.clientWidth) return;
    row.scrollTo?.({ left: button.offsetLeft - (row.clientWidth - button.offsetWidth) / 2, behavior: reducedMotion ? "auto" : "smooth" });
  }, [selected, reducedMotion]);

  useEffect(() => {
    const element = section.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.2 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Arrow keys turn the orbit while the hero is on screen, unless focus is in a field or elsewhere on the page.
  useEffect(() => {
    if (!inView) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const target = event.target as Node | null;
      if (isTyping(target)) return;
      if (target && target !== document.body && !section.current?.contains(target)) return;
      event.preventDefault();
      turn(event.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inView, turn]);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if ((event.target as HTMLElement).closest("a, button, .orbit-preview")) return;
    const width = section.current?.clientWidth || window.innerWidth;
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, width, horizontal: null };
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (start.horizontal === null) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      // A mostly vertical gesture is a page scroll; leave it alone.
      start.horizontal = Math.abs(dx) > Math.abs(dy);
      if (start.horizontal) {
        try {
          event.currentTarget.setPointerCapture?.(event.pointerId);
        } catch {
          // The pointer is already gone; the drag still ends on pointerup or pointercancel.
        }
      }
    }
    if (start.horizontal) setDrag(Math.max(-0.95, Math.min(0.95, -dx / (start.width * DRAG_WIDTH))));
  };

  const endDrag = (event: PointerEvent<HTMLElement>, cancelled: boolean) => {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    pointer.current = null;
    if (!start.horizontal) return;
    const travelled = -(event.clientX - start.x) / (start.width * DRAG_WIDTH);
    setDrag(0);
    if (!cancelled && Math.abs(travelled) >= 0.25) turn(Math.sign(travelled));
  };

  const onWheel = (event: WheelEvent<HTMLElement>) => {
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) || Math.abs(event.deltaX) < 12) return;
    if (event.timeStamp - lastWheel.current < WHEEL_COOLDOWN_MS) return;
    lastWheel.current = event.timeStamp;
    turn(event.deltaX > 0 ? 1 : -1);
  };

  const previous = LAYERS[mod(selected - 1, COUNT)];
  const next = LAYERS[mod(selected + 1, COUNT)];

  return (
    <section
      ref={section}
      className={`orbit-hero${drag !== 0 ? " is-dragging" : ""}`}
      aria-roledescription="carousel"
      aria-label="Platform layers"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => endDrag(event, false)}
      onPointerCancel={(event) => endDrag(event, true)}
      onWheel={onWheel}
    >
      <div className="orbit-stage" aria-hidden="true">
        {showScene && (
          <SceneBoundary onError={() => setSceneFailed(true)}>
            <Suspense fallback={null}>
              <OrbitScene
                looks={LOOKS}
                position={position}
                drag={drag}
                running={inView}
                reducedMotion={reducedMotion}
                centred={centred}
                onReady={() => setSceneReady(true)}
              />
            </Suspense>
          </SceneBoundary>
        )}
        <OrbitFallback looks={LOOKS} position={fallbackPosition} hidden={showScene && sceneReady} />
      </div>

      <div className="orbit-hero__copy shell">
{!embedded && <div className="orbit-hero__intro">
          <p className="hero-introduction">Built and operated in the open.</p>
          <h1>{PORTFOLIO_PROFILE.name}<br /><span>{PORTFOLIO_PROFILE.role}.</span></h1>
          <p className="orbit-hero__lede">
            A seven-node Kubernetes homelab on Proxmox, with GitOps delivery and observability.
            Explore the decisions, results and source behind the platform.
          </p>
          <div className="orbit-hero__actions">
            <TextureButton asChild><a href="#selected-work">View selected work <span aria-hidden="true">↓</span></a></TextureButton>
            <a className="hero-overview-link" href="#contact">Discuss a role <span aria-hidden="true">→</span></a>
          </div>
          <p className="orbit-hero__caption">Six connected layers. Turn the orbit to inspect them.</p>
        </div>}

        <div className="orbit-hero__detail">
          <div key={layer.id} className="orbit-layer" aria-roledescription="slide" aria-label={`${selected + 1} of ${COUNT}`}>
            <p className="orbit-layer__index">Layer {pad(selected + 1)} / {pad(COUNT)}</p>
            <h2>{layer.title}</h2>
            <p className="orbit-layer__line">{layer.line}</p>
            <div className="orbit-layer__actions">
              <a className="button button-primary" href={layer.page.href}>{layer.page.label} <span aria-hidden="true">→</span></a>
              <a className="button button-quiet" href={layer.source.href} rel="noreferrer">{layer.source.label} <span aria-hidden="true">↗</span></a>
            </div>
          </div>

          <GlassSurface className="orbit-preview">
            <p className="orbit-preview__name"><span className="orbit-preview__dot" aria-hidden="true" />{layer.name}</p>
            <dl>
              {layer.facts.map((fact) => (
                <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>
              ))}
            </dl>
          </GlassSurface>
        </div>
      </div>

      <div className="orbit-nav shell">
        <button type="button" className="orbit-nav__step" onClick={() => turn(-1)} aria-label={`Previous layer: ${previous.name}`}>
          <span aria-hidden="true">←</span>
        </button>
        <div ref={index} className="orbit-nav__index" role="group" aria-label="Choose a layer">
          <AnimatedBackground value={layer.id} reducedMotion={reducedMotion}>
          {LAYERS.map((item, index) => (
            <button
              key={item.id}
              data-id={item.id}
              type="button"
              aria-current={index === selected ? "true" : undefined}
              onClick={() => choose(index)}
            >
              {item.name}
            </button>
          ))}
          </AnimatedBackground>
        </div>
        <button type="button" className="orbit-nav__step" onClick={() => turn(1)} aria-label={`Next layer: ${next.name}`}>
          <span aria-hidden="true">→</span>
        </button>
      </div>

      <p className="sr-only" aria-live="polite">Layer {selected + 1} of {COUNT}: {layer.name}. {layer.title}</p>
    </section>
  );
}
