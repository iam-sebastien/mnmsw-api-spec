import { useCallback, useState, type KeyboardEvent } from "react";
import { TOUR_STEPS, tourStepIndex } from "@/content/tour";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useReducedMotion } from "@/hooks/useMotion";
import { AT, stepMoves, visibleLabels } from "./layout";
import { TourScene } from "./TourScene";
import "@/styles/tour.css";

const PARAM = "tour";
export const TOUR_ANCHOR = "architecture-tour";

function initialStep(): number {
  if (typeof window === "undefined") return 0;
  return tourStepIndex(new URLSearchParams(window.location.search).get(PARAM));
}

/** Keeps the address pointing at the step on screen, without adding a history entry for every step. */
function rememberStep(index: number) {
  const url = new URL(window.location.href);
  if (index === 0) url.searchParams.delete(PARAM);
  else url.searchParams.set(PARAM, TOUR_STEPS[index].id);
  url.hash = TOUR_ANCHOR;
  window.history.replaceState(window.history.state, "", url);
}

/**
 * A guided walk through the platform, one layer per step: the picture gains what the step describes, and the text
 * beside it says the same in words, so nothing depends on seeing the picture.
 */
export function ArchitectureTour() {
  const [index, setIndex] = useState(initialStep);
  const [run, setRun] = useState(0);
  const [announce, setAnnounce] = useState("");
  const reduced = useReducedMotion();
  const compact = useMediaQuery("(max-width: 600px)");
  const step = TOUR_STEPS[index];
  const last = index === TOUR_STEPS.length - 1;
  const next = last ? TOUR_STEPS[0] : TOUR_STEPS[index + 1];

  const go = useCallback((target: number) => {
    const bounded = Math.max(0, Math.min(TOUR_STEPS.length - 1, target));
    setIndex(bounded);
    setRun((value) => value + 1);
    setAnnounce(`Step ${bounded + 1} of ${TOUR_STEPS.length}: ${TOUR_STEPS[bounded].name}`);
    rememberStep(bounded);
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowRight" && !last) { event.preventDefault(); go(index + 1); }
    if (event.key === "ArrowLeft" && index > 0) { event.preventDefault(); go(index - 1); }
  };

  const labels = visibleLabels(index);
  return (
    <section id={TOUR_ANCHOR} className="architecture-tour" aria-labelledby="architecture-tour-title">
      <header className="architecture-tour__header">
        <p className="eyebrow">PLATFORM TOUR / {TOUR_STEPS.length} STEPS</p>
        <h2 id="architecture-tour-title">Walk through the platform.</h2>
        <p className="section-lede">
          Start with the machine, follow a request in and a change out, then see what guards it, watches it and backs it up.
          Each step adds one layer to the picture.
        </p>
      </header>

      <div className="architecture-tour__stage">
        <figure className="architecture-tour__figure">
          <TourScene step={index} run={run} reduced={reduced} compact={compact} alt={step.alt} />
          <ol className="architecture-tour__legend" aria-label="Labels in the picture">
            {labels.map((label) => <li key={label.id}>{label.text}</li>)}
          </ol>
          <div className="architecture-tour__below">
            <p className="architecture-tour__note">
              {index >= AT.change && "A drawing of the idea, not a map: the platform layer is lifted above the cluster so it can be seen, but it runs on the same seven machines."}
            </p>
            {!reduced && stepMoves(index) && (
              <button type="button" onKeyDown={onKeyDown} className="architecture-tour__replay" onClick={() => setRun((value) => value + 1)}>
                Replay the animation
              </button>
            )}
          </div>
        </figure>

        <nav className="architecture-tour__nav" aria-label="Tour steps">
          <button type="button" onKeyDown={onKeyDown} className="button button-quiet" aria-disabled={index === 0}
            onClick={() => index > 0 && go(index - 1)}>← Back</button>
          <ol className="architecture-tour__rail">
            {TOUR_STEPS.map((item, i) => (
              <li key={item.id}>
                <button type="button" onKeyDown={onKeyDown} aria-current={i === index ? "step" : undefined} onClick={() => go(i)}
                  aria-label={`Step ${i + 1}: ${item.name}`} title={item.name}>
                  <span className="architecture-tour__number" aria-hidden="true">{i + 1}</span>
                  {i === index && <span className="architecture-tour__name" aria-hidden="true">{item.name}</span>}
                </button>
              </li>
            ))}
          </ol>
          <button type="button" onKeyDown={onKeyDown} className="button button-primary" onClick={() => go(last ? 0 : index + 1)}>
            {last ? "Start again" : `Next: ${next.name}`} <span aria-hidden="true">{last ? "↺" : "→"}</span>
          </button>
        </nav>

        <div className="architecture-tour__story">
          <div>
            <p className="architecture-tour__count">Step {index + 1} of {TOUR_STEPS.length}</p>
            <h3>{step.title}</h3>
            {step.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </div>
          <div>
            <dl className="architecture-tour__facts">
              {step.facts.map((fact) => (
                <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>
              ))}
            </dl>
            <h4>{step.changesTitle ?? "Added in this step"}</h4>
            <ul className="architecture-tour__changes">
              {step.changes.map((change) => <li key={change}>{change}</li>)}
            </ul>
            <p className="architecture-tour__evidence">
              Source: {step.evidence.map((item, i) => (
                <span key={item.href}>{i > 0 && ", "}<a href={item.href}>{item.label}</a></span>
              ))}
            </p>
            <a className="text-link" href={step.follow.href}>{step.follow.label} →</a>
          </div>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{announce}</p>
    </section>
  );
}
