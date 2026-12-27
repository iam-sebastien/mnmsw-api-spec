import { useSyncExternalStore, type CSSProperties } from "react";
import { RunBoard } from "@/components/RunBoard";
import { FooterGlobe } from "@/globe/FooterGlobe";
import { SoundSwitch } from "./SoundSwitch";
import { ClusterMorph } from "@/morph/ClusterMorph";
import type { usePublicStatus } from "@/hooks/usePublicStatus";
import { useReducedMotion } from "@/hooks/useMotion";
import { EXPLORE, HEADLINE, PRIMARY_ACTION, SUMMARY } from "@/eagle/content";
import { StatusStripView } from "@/eagle/StatusStrip";
import { skyAvailable } from "@/sky/painter";
import { onSky, sky } from "@/sky/store";
import { useFlight } from "@/sky/useFlight";
import { factsFor } from "@/objects/facts";
import { useFeatureObjects } from "@/objects/useFeatureObjects";
import "@/styles/run.css";
import { CLOSING, RUN_FRAME, TAGLINE, TILES_TITLE, WATCH_ACTION, flightLine, interviewLink, tiles } from "./content";
import "./home.css";
import "./scrub.css";
import "@/sky/flight.css";

/** Which line of the headline this is, for the stagger of its arrival (home.css). */
const lineIndex = (index: number) => ({ "--line": index }) as CSSProperties;

/**
 * The home page, over the sky the whole site now sits on. It opens in a cabin: the first screen says what the owner does and
 * shows the platform is up, beside a window. Scrolling is the camera (sky/flight.ts): the words on the wall slide away, the
 * camera goes through the glass, the frame leaves, and one line of the run is read in open sky. A small word on the first
 * screen says to scroll, and goes with the first scroll. Then the window plays one real pipeline run; then the live cluster,
 * solid and then wire as the page scrolls (morph/); then a ledger with one row for each page of evidence, each with the figure
 * that page publishes, with a small lit object beside it that turns under the pointer where there is room and a graphics context
 * (objects/); then the way in for a recruiter. Everything on it is already published elsewhere on the site.
 *
 * Anyone who asked for reduced motion, and any browser that cannot draw the sky, gets no flight: the first screen is simply
 * the first screen, over the still sky (or the stars).
 */
export function NightHome({ status }: { status: ReturnType<typeof usePublicStatus> }) {
  const reduced = useReducedMotion();
  const objects = useFeatureObjects();
  const lost = useSyncExternalStore(onSky, () => sky.lost);
  const flying = !reduced && !lost && skyAvailable();
  const stage = useFlight(flying);

  return (
    <main className="night-home">
      <div ref={stage} className="night-stage" data-flying={flying ? "" : undefined}>
        <div className="night-pin">
          <section className="night-hero shell" aria-labelledby="night-title" data-layer="hero">
            <h1 id="night-title" className="night-title">
              <span className="night-line" style={lineIndex(0)}>{HEADLINE[0]}</span>{" "}
              <span className="night-line" style={lineIndex(1)}><em>{HEADLINE[1]}</em></span>{" "}
              <span className="night-line" style={lineIndex(2)}>{HEADLINE[2]}</span>
            </h1>
            <p className="night-summary"><span className="night-tagline">{TAGLINE}.</span> {SUMMARY}</p>
            <div className="night-status"><StatusStripView feed={status} /></div>
            <div className="night-actions">
              <a className="button button-primary" href={PRIMARY_ACTION.href}>{PRIMARY_ACTION.label}</a>
              <a className="button button-quiet" href={WATCH_ACTION.href}>{WATCH_ACTION.label}</a>
            </div>
          </section>
          {flying && (
            <div className="night-beyond shell" aria-hidden="true" data-layer="beyond">
              <p className="night-beyond__line">{flightLine()}</p>
            </div>
          )}
          {flying && (
            <div className="night-cue" aria-hidden="true" data-layer="cue">
              <span>
                Scroll
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </div>
          )}
        </div>
      </div>

      <section id="run" className="night-run shell" aria-label={RUN_FRAME.title}>
        <div className="night-window">
          <div className="night-window__bar">
            <span className="night-window__title">{RUN_FRAME.title}</span>
            <a href={RUN_FRAME.link.href}>{RUN_FRAME.link.label} <span aria-hidden="true">→</span></a>
          </div>
          <RunBoard hrefBase={RUN_FRAME.link.href} />
          <p className="night-window__caption">{RUN_FRAME.caption}</p>
        </div>
      </section>

      <ClusterMorph applications={status.applications} loading={status.loading} />

      <section className="night-tiles shell" aria-labelledby="night-tiles-title">
        <h2 id="night-tiles-title">{TILES_TITLE}</h2>
        <ul className="night-ledger" ref={objects.listRef} data-objects={objects.on ? "" : undefined}>
          {tiles().map((tile) => (
            <li key={tile.href}>
              <a href={tile.href}>
                {objects.on && factsFor(tile.href) ? <canvas className="night-ledger__object" data-object={factsFor(tile.href)?.kind} aria-hidden="true" /> : null}
                <span className="night-ledger__label">{tile.label}</span>
                <span className="night-ledger__figure">{tile.figure}</span>
                <span className="night-ledger__caption">{tile.caption}</span>
                <span className="night-ledger__go" aria-hidden="true">→</span>
              </a>
            </li>
          ))}
        </ul>
        <ul className="night-ledger night-ledger--more" data-objects={objects.on ? "" : undefined}>
          <li>
            <a href={interviewLink().href}>
              <span className="night-ledger__label">{interviewLink().label}</span>
              <span className="night-ledger__caption">{interviewLink().detail}</span>
              <span className="night-ledger__go" aria-hidden="true">→</span>
            </a>
          </li>
        </ul>
      </section>

      <section className="night-close shell" aria-labelledby="night-close-title">
        <h2 id="night-close-title">{CLOSING.title}</h2>
        <p>{CLOSING.body}</p>
        <div className="night-actions">
          <a className="button button-primary" href={EXPLORE.href}>{EXPLORE.label}</a>
          <a className="button button-quiet" href="/about#contact">Get in touch</a>
        </div>
        <FooterGlobe />
      </section>

      <SoundSwitch />
    </main>
  );
}
