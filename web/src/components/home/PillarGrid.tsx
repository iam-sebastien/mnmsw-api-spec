import { useEffect, useMemo, useRef, useState } from "react";
import { PILLARS } from "@/content/home";
import { PLATFORM_PAGES } from "@/content/platform";
import { KIND_BY_PATH, KIND_NOUN, type PillarKind } from "@/effects/pillar3d/kinds";
import type { PillarStage } from "@/effects/pillar3d/stage";
import { webglAvailable } from "@/hooks/useMotion";

type Status = "loading" | "ready" | "failed";

interface Nodes {
  card: HTMLElement | null;
  canvas: HTMLCanvasElement | null;
}

/**
 * The four pillar cards. Each has an object that turns with the pointer where the device can draw one: the 3D code
 * loads after the page, one WebGL renderer serves all four, and a card whose object cannot start simply has no artwork.
 * Headings, text and links stay ordinary HTML either way, and the whole card is one link.
 */
export function PillarGrid({ reducedMotion }: { reducedMotion: boolean }) {
  const supports3d = useMemo(() => webglAvailable(), []);
  const [status, setStatus] = useState<Status>("loading");
  const stage = useRef<PillarStage | null>(null);
  const nodes = useRef(new Map<PillarKind, Nodes>());

  useEffect(() => {
    if (!supports3d) return;
    let cancelled = false;
    let created: PillarStage | undefined;

    import("@/effects/pillar3d/stage")
      .then(({ createPillarStage }) => {
        if (cancelled) return;
        created = createPillarStage({ reducedMotion });
        nodes.current.forEach(({ card, canvas }, kind) => {
          if (card && canvas) created?.register(kind, card, canvas);
        });
        stage.current = created;
        setStatus("ready");
      })
      .catch((error: unknown) => {
        console.error("The pillar objects could not start; the cards stay plain.", error);
        created?.dispose();
        if (!cancelled) setStatus("failed");
      });

    return () => {
      cancelled = true;
      stage.current = null;
      created?.dispose();
    };
  }, [supports3d, reducedMotion]);

  const hasArt = supports3d && status !== "failed";

  return (
    <ul className="pillar-grid">
      {PLATFORM_PAGES.map((page) => {
        const kind = KIND_BY_PATH[page.path];
        const slot = (): Nodes => {
          let entry = nodes.current.get(kind);
          if (!entry) {
            entry = { card: null, canvas: null };
            nodes.current.set(kind, entry);
          }
          return entry;
        };
        return (
          <li key={page.path} className="flashlight" data-flashlight ref={(element) => { slot().card = element; }}>
            <span className="flashlight__glow" aria-hidden="true" />
            {hasArt && (
              <div className="pillar-art">
                <canvas aria-hidden="true" ref={(element) => { slot().canvas = element; }} />
                {status === "ready" && (
                  <button
                    type="button"
                    className="pillar-art__turn"
                    aria-label={`Turn the ${KIND_NOUN[kind]}`}
                    onClick={() => stage.current?.turn(kind)}
                  >
                    <span aria-hidden="true">↻</span>
                  </button>
                )}
              </div>
            )}
            <a className="home-pillars__link" href={page.path}>
              <span className="home-pillars__label">{page.navLabel}</span>
              <strong>{page.title}</strong>
              <span className="home-pillars__line">{PILLARS[page.path]}</span>
              <span className="home-pillars__go" aria-hidden="true">→</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
