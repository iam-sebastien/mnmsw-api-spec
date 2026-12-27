import { useEffect, useRef, useState, type CSSProperties } from "react";
import { RUN_STEPS } from "@/content/run";
import { useReducedMotion } from "@/hooks/useMotion";
import { PLAYBACK_MS, buildPlayback, clockAt, durationLabel, shownAt } from "@/lib/runPlayback";

const PLAYBACK = buildPlayback(RUN_STEPS);
const TOOK = durationLabel(PLAYBACK.total);

type Mode = "idle" | "playing" | "done";

/** A step's time may carry a word before the clock ("by 23:32"). The word is shown beside the flaps; only the clock is flipped. */
function qualifier(time: string): { word: string; clock: string } {
  const match = /^([A-Za-z]+)\s+(\d.*)$/.exec(time);
  return match ? { word: match[1]!, clock: match[2]! } : { word: "", clock: time };
}

/**
 * The run as a departures board, and a control that plays it back: the run's own clock runs from the merge to the scanned
 * staging in a few seconds and each step lights when the clock reaches it. The board is whole until someone asks, so a
 * visitor who just reads gets every step at once; with reduced motion there is no control at all. A step's link is
 * "#id" on the run page itself; a page that shows the board elsewhere gives the run page's address as `hrefBase`.
 */
export function RunBoard({ hrefBase = "" }: { hrefBase?: string }) {
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<Mode>("idle");
  const [shown, setShown] = useState(RUN_STEPS.length);
  const frame = useRef(0);
  const clock = useRef<HTMLSpanElement>(null);
  const track = useRef<HTMLSpanElement>(null);

  const cancel = () => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
  };
  // Leaving the page ends a playback that is running, and so does turning reduced motion on: the board goes back to whole.
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  useEffect(() => {
    if (reduced) cancelAnimationFrame(frame.current);
  }, [reduced]);
  const [wasReduced, setWasReduced] = useState(reduced);
  if (wasReduced !== reduced) {
    setWasReduced(reduced);
    if (reduced) {
      setMode("idle");
      setShown(RUN_STEPS.length);
    }
  }

  const paint = (progress: number) => {
    if (clock.current) clock.current.textContent = `${clockAt(PLAYBACK, progress)} UTC`;
    if (track.current) track.current.style.transform = `scaleX(${progress})`;
  };

  const play = () => {
    cancel();
    let began: number | undefined;
    let count = shownAt(PLAYBACK, 0);
    paint(0);
    setMode("playing");
    setShown(count);
    // The clock and the line move by their own style; the page re-renders only when a step lights, not on every frame.
    const tick = (now: number) => {
      began ??= now;
      const progress = Math.min(1, Math.max(0, (now - began) / PLAYBACK_MS));
      paint(progress);
      const reached = shownAt(PLAYBACK, progress);
      if (reached !== count) {
        count = reached;
        setShown(reached);
      }
      if (progress < 1) {
        frame.current = requestAnimationFrame(tick);
      } else {
        frame.current = 0;
        setMode("done");
      }
    };
    frame.current = requestAnimationFrame(tick);
  };

  const stop = () => {
    cancel();
    setMode("idle");
    setShown(RUN_STEPS.length);
  };

  const playing = mode === "playing";
  return (
    <section className={`run-board${playing ? " is-playing" : ""}`} aria-labelledby="run-board-title">
      <h2 id="run-board-title" className="sr-only">The run, as a departures board</h2>
      {!reduced && (
        <div className="run-board__bar">
          <button type="button" className="run-board__play" onClick={playing ? stop : play}>
            {playing ? "Stop" : mode === "done" ? "Watch again" : "Watch the run"}
          </button>
          {/* Its text is written by the frame loop; the text React renders never changes, so the two never disagree. */}
          <span className="run-board__clock" ref={clock} aria-hidden="true" hidden={mode === "idle"}>{`${clockAt(PLAYBACK, 0)} UTC`}</span>
          <span className="run-board__track" aria-hidden="true" hidden={mode === "idle"}><span ref={track} /></span>
          <span className="run-board__note">
            {mode === "done" ? `Merge to a scanned staging: ${TOOK}.` : `${TOOK}, played in ${PLAYBACK_MS / 1000} seconds.`}
          </span>
          <span role="status" className="sr-only">
            {playing ? "Playing the run." : mode === "done" ? `The run took ${TOOK}.` : ""}
          </span>
        </div>
      )}
      <ol>
        {RUN_STEPS.map((step, index) => {
          const pending = playing && index >= shown;
          const now = playing && index === shown - 1;
          return (
            <li key={step.id} className={`${pending ? "is-pending" : playing ? "is-shown" : ""}${now ? " is-now" : ""}`.trim() || undefined}>
              <a href={`${hrefBase}#${step.id}`} className={step.refused ? "is-refused" : undefined}>
                <span className="run-board__time" aria-label={step.time}>
                  {/* A qualifier ("by 23:32") stands in the margin, so every row's flaps, and every title, start in the same place. */}
                  {qualifier(step.time).word ? <span className="run-board__by" aria-hidden="true">{qualifier(step.time).word}</span> : null}
                  {[...qualifier(step.time).clock].map((char, position) => (
                    <span key={position} className="run-board__flap" style={{ "--d": position } as CSSProperties} aria-hidden="true">{char}</span>
                  ))}
                </span>
                <span className="run-board__title">{step.title}</span>
                {step.refused ? <span className="run-board__flag">Refused</span> : <span className="run-board__go" aria-hidden="true">↓</span>}
              </a>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
