import { useEffect, useRef, useState } from "react";
import { RUN_STEPS } from "@/content/run";
import { useReducedMotion } from "@/hooks/useMotion";
import { PLAYBACK_MS, buildPlayback, clockAt, durationLabel, shownAt } from "@/lib/runPlayback";

const PLAYBACK = buildPlayback(RUN_STEPS);
const TOOK = durationLabel(PLAYBACK.total);

/** How long the finished run stays up before the reel starts again. */
export const REEL_HOLD_MS = 3_000;

/**
 * The recorded run, playing by itself in the home page's window: the run's own steps, listed, each lit when the run's own clock reaches
 * it, from the merge to the scanned staging in a few seconds, then held, then again. It only places the steps the run's own record
 * (content/run.ts) already holds on one clock (lib/runPlayback.ts): it adds no step, time or figure.
 *
 * Every step is always in the list, so a reader that does not see the animation gets the whole run; a step not yet reached is only
 * dimmed. With reduced motion nothing moves and every step stands lit. The reel stops while it is off screen. The clock and the line
 * move by their own style; the list re-renders only when a step lights, not on every frame.
 */
export function RunReel() {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(() => (reduced ? RUN_STEPS.length : shownAt(PLAYBACK, 0)));
  const [onScreen, setOnScreen] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const track = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = root.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const watcher = new IntersectionObserver(([entry]) => setOnScreen(entry?.isIntersecting ?? true));
    watcher.observe(element);
    return () => watcher.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || !onScreen) return;
    let frame = 0;
    let began: number | undefined;
    let count = -1;
    const tick = (now: number) => {
      began ??= now;
      const progress = Math.min(1, ((now - began) % (PLAYBACK_MS + REEL_HOLD_MS)) / PLAYBACK_MS);
      if (clock.current) clock.current.textContent = `${clockAt(PLAYBACK, progress)} UTC`;
      if (track.current) track.current.style.transform = `scaleX(${progress})`;
      const reached = shownAt(PLAYBACK, progress);
      if (reached !== count) {
        count = reached;
        setShown(reached);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reduced, onScreen]);

  const lit = reduced ? RUN_STEPS.length : shown;
  return (
    <div className="night-reel" ref={root}>
      {/* Remounted when reduced motion changes, so the text the frame loop wrote is replaced by the text React renders. */}
      <div className="night-reel__head" aria-hidden="true" key={reduced ? "still" : "moving"}>
        <span className="night-reel__clock" ref={clock}>{`${clockAt(PLAYBACK, reduced ? 1 : 0)} UTC`}</span>
        <span className="night-reel__track"><span ref={track} style={{ transform: `scaleX(${reduced ? 1 : 0})` }} /></span>
        <span className="night-reel__took">{TOOK}</span>
      </div>
      <ol className="night-reel__steps" aria-label={`The run, step by step: merge to a scanned staging in ${TOOK}`}>
        {RUN_STEPS.map((step, index) => {
          const pending = index >= lit;
          const now = !reduced && index === lit - 1;
          const classes = [pending ? "is-pending" : "is-shown", now ? "is-now" : "", step.refused ? "is-refused" : ""].filter(Boolean).join(" ");
          return (
            <li key={step.id} className={classes}>
              <span className="night-reel__time">{step.time}</span>
              <span className="night-reel__title">{step.title}</span>
              {step.refused ? <span className="night-reel__flag">Refused</span> : <span className="night-reel__dot" aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
