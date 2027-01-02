import { Component, lazy, Suspense, useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import type { PublicApplication } from "@/api/status";
import { layoutCluster, summarise, toneOf, type ClusterLayout } from "@/components/live/clusterLayout";
import { slowConnection, useReducedMotion, webglAvailable } from "@/hooks/useMotion";
import { createBus } from "./bus";
import { LIVE_LINK, MORPH_TITLE, PANE_NOTE, PLACE_NOTE, UNREACHABLE, WAITING, liveLine, structureLine } from "./content";
import { captionWeights, sheetShow, STILL_PROGRESS } from "./morphMath";
import { useNear, useStageProgress } from "./useStage";
import "./morph.css";

const Scene = lazy(() => import("./MorphScene"));

/** If the scene throws while it starts, the section turns into its list and says nothing about it. */
class SceneBoundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** The same applications as a list: one row for each project, one dot for each application, coloured as the live view colours them. */
function Ledger({ layout }: { layout: ClusterLayout }) {
  return (
    <ul className="morph__ledger" aria-label="Applications by project">
      {layout.groups.map((group) => {
        const members = group.members.map((index) => layout.points[index]!);
        const healthy = members.filter((point) => toneOf(point.health) === "good").length;
        return (
          <li key={group.project}>
            <span className="morph__project">{group.project}<small>{members.length}</small></span>
            <span className="morph__dots" role="img" aria-label={`${members.length} applications, ${healthy} healthy`}>
              {members.map((point) => <span key={point.name} className="morph__dot" data-tone={toneOf(point.health)} />)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

type Mode = "scrub" | "still" | "list";

/**
 * The cluster the live page turns, on the home page, drawn as it is read and then as it is built. The solid half is the live
 * view's own cloud (every application Argo CD runs, coloured by health); a front sweeps across it as the page scrolls, and
 * behind the front the same points become wire: each application's mesh, a ring set round each project, and the lines that
 * tie an application to its project. Both halves come from the status feed the page already holds, so nothing is drawn that
 * the feed did not return; with no feed there is a sentence saying so, and no picture.
 *
 * Three ways it can be shown. "scrub" (a tall pinned stage, the front moves with the scroll) is the default where a graphics
 * context can be had. "still" (the front held in the middle, no pinning) is for anyone who asked for reduced motion. "list"
 * (no picture, the ledger) is for phones, Save-Data and slow connections, browsers without WebGL, a lost context, or no feed.
 */
export function ClusterMorph({ applications, loading }: { applications: PublicApplication[] | undefined; loading: boolean }) {
  const reduced = useReducedMotion();
  const [lost, setLost] = useState(false);
  const canDraw = useMemo(() => webglAvailable() && !slowConnection(), []);
  const list = useMemo(() => applications ?? [], [applications]);
  const live = list.length > 0;
  const layout = useMemo(() => layoutCluster(list), [list]);
  const summary = useMemo(() => summarise(list), [list]);

  const mode: Mode = live && canDraw && !lost ? (reduced ? "still" : "scrub") : "list";
  const stage = useRef<HTMLDivElement>(null);
  const liveCaption = useRef<HTMLSpanElement>(null);
  const structureCaption = useRef<HTMLSpanElement>(null);
  const paneNote = useRef<HTMLParagraphElement>(null);
  const [bus] = useState(() => createBus(STILL_PROGRESS));
  const near = useNear(stage, mode !== "list");

  const follow = useCallback((progress: number) => {
    bus.set(progress);
    const weight = captionWeights(progress);
    for (const [element, value] of [[liveCaption.current, weight.live], [structureCaption.current, weight.structure]] as const) {
      if (!element) continue;
      element.style.opacity = value.toFixed(3);
      element.style.visibility = value < 0.02 ? "hidden" : "visible";
    }
    // The note about the pane is there while the pane is (it is gone at both ends, where the front is outside the cloud).
    if (paneNote.current) {
      const shown = sheetShow(progress);
      paneNote.current.style.opacity = shown.toFixed(3);
      paneNote.current.style.visibility = shown < 0.02 ? "hidden" : "visible";
    }
  }, [bus]);
  useStageProgress(stage, mode === "scrub", follow);

  const lines = live ? { live: liveLine(summary), structure: structureLine(summary, layout.groups.length) } : null;

  return (
    <section className="morph" data-mode={mode} aria-labelledby="morph-title">
      <div ref={stage} className="morph__stage">
        <div className="morph__pin shell">
          <header className="morph__head">
            <h2 id="morph-title">{MORPH_TITLE}</h2>
            {lines ? (
              <>
                <p className="morph__caption" aria-hidden={mode === "scrub" || undefined}>
                  <span ref={liveCaption} data-state="live">{lines.live}</span>
                  {mode !== "list" ? <span ref={structureCaption} data-state="structure">{lines.structure}</span> : null}
                </p>
                {mode === "scrub" ? <p className="morph__sr">{lines.live}. {lines.structure}.</p> : null}
              </>
            ) : (
              <p className="morph__caption">{loading ? WAITING : UNREACHABLE}</p>
            )}
          </header>

          {mode === "list" ? (
            live ? <Ledger layout={layout} /> : null
          ) : (
            <div className="morph__canvas" aria-hidden="true">
              {near ? (
                <SceneBoundary onFail={() => setLost(true)}>
                  <Suspense fallback={null}>
                    <Scene layout={layout} bus={bus} onLost={() => setLost(true)} />
                  </Suspense>
                </SceneBoundary>
              ) : null}
            </div>
          )}

          <footer className="morph__foot">
            <a href={LIVE_LINK.href}>{LIVE_LINK.label} <span aria-hidden="true">→</span></a>
            {mode !== "list" ? <p>{PLACE_NOTE}</p> : null}
            {mode !== "list" ? <p ref={paneNote} className="morph__pane" aria-hidden="true">{PANE_NOTE}</p> : null}
          </footer>
        </div>
      </div>
    </section>
  );
}
