import type { CSSProperties } from "react";
import { EvidenceLinks } from "@/components/EvidenceLinks";
import { VERIFIED_ON } from "@/content/platform";
import {
  DIGEST_CHANGES, PRODUCTION_PATH, RUN_CHANGES, RUN_FACTS, RUN_SOURCES, RUN_STEPS, RUN_TIMING,
} from "@/content/run";
import "@/styles/record.css";
import "@/styles/run.css";

/** One real CI/CD run, merge to a scanned staging environment, told with its timestamps and its pull requests. */
export function PipelineRunPage() {
  return (
    <main className="page shell">
      <section className="page-hero">
        <div>
          <p className="eyebrow">FIELD NOTES / ONE RUN</p>
          <h1>One commit, from merge to staging.</h1>
          <p className="page-lede">A real run, step by step. The cluster refused it once, and was right to. Times are UTC.</p>
        </div>
        <dl className="run-facts" aria-label="The run in brief">
          {RUN_FACTS.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.href ? <a href={fact.href} rel="noreferrer">{fact.value}</a> : fact.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="run-board" aria-labelledby="run-board-title">
        <h2 id="run-board-title" className="sr-only">The run, as a departures board</h2>
        <ol>
          {RUN_STEPS.map((step) => (
            <li key={step.id}>
              <a href={"#" + step.id} className={step.refused ? "is-refused" : undefined}>
                <span className="run-board__time" aria-label={step.time}>
                  {[...step.time].map((char, index) => (
                    <span key={index} className="run-board__flap" style={{ "--d": index } as CSSProperties} aria-hidden="true">{char}</span>
                  ))}
                </span>
                <span className="run-board__title">{step.title}</span>
                {step.refused ? <span className="run-board__flag">Refused</span> : <span className="run-board__go" aria-hidden="true">↓</span>}
              </a>
            </li>
          ))}
        </ol>
      </section>

      <section id="timeline"  aria-label="Timeline">
        <ol className="run-timeline">
          {RUN_STEPS.map((step) => (
            <li id={step.id} key={step.id} className={`run-step${step.refused ? " is-refused" : ""}`}>
              <p className="run-time">
                {step.day && <span className="run-day">{step.day}</span>}
                {step.at ? <time dateTime={step.at}>{step.time}</time> : <span>{step.time}</span>}
              </p>
              <h2>{step.title}</h2>
              <div className="flex flex-col gap-3">
                <p>{step.body}</p>
                {step.outcome && <p className="run-outcome">{step.outcome}</p>}
                <EvidenceLinks items={step.evidence} />
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="one-line" className="record-section" aria-labelledby="one-line-title">
        <h2 id="one-line-title" className="record-heading">The whole deploy is one line</h2>
        <p className="section-lede">
          Each promotion changes one digest in one environment's overlay, and Argo CD does the rest. A rollback is the
          same change with the previous digest.
        </p>
        {DIGEST_CHANGES.map((change) => (
          <figure className="run-diff" key={change.environment}>
            <figcaption>
              {change.environment}, pull request{" "}
              <a href={change.pullRequest.href} rel="noreferrer">{change.pullRequest.label}</a>
            </figcaption>
            <pre>
              <del><span className="sr-only">Removed: </span>- {change.before}</del>
              <ins><span className="sr-only">Added: </span>+ {change.after}</ins>
            </pre>
          </figure>
        ))}
      </section>

      <section id="timing" className="record-section" aria-labelledby="timing-title">
        <h2 id="timing-title" className="record-heading">How long each part took</h2>
        <dl className="record-pairs">
          {RUN_TIMING.map((item) => (
            <div key={item.span}>
              <dt>{item.span}</dt>
              <dd>{item.took}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="production" className="record-section" aria-labelledby="production-title">
        <h2 id="production-title" className="record-heading">Not yet: production</h2>
        <p className="section-lede run-production">{PRODUCTION_PATH.body}</p>
        <EvidenceLinks items={PRODUCTION_PATH.evidence} />
        <a className="text-link mt-3 inline-block" href={PRODUCTION_PATH.follow.href}>{PRODUCTION_PATH.follow.label} →</a>
      </section>

      <section id="since" className="record-section" aria-labelledby="since-title">
        <h2 id="since-title" className="record-heading">What changed since</h2>
        <ul className="record-limits run-changes">
          {RUN_CHANGES.map((change) => (
            <li key={change.title}>
              <h3>{change.title}</h3>
              <p>{change.body}</p>
              <EvidenceLinks items={change.evidence} />
            </li>
          ))}
        </ul>
      </section>

      <footer className="record-sources">
        <p className="subtle-note m-0">
          Every time given to the minute comes from the pull requests on GitHub. When delivery run #3 started, how long
          it and its ZAP scan took, and its result come from Jenkins' own metrics; which image each environment runs
          was read from the cluster. Both were read-only, on <time dateTime={VERIFIED_ON}>{VERIFIED_ON}</time>. The
          Jenkins logs and the ZAP report are not public: Jenkins' pages are reachable only on the private network.
        </p>
        <EvidenceLinks items={RUN_SOURCES} />
      </footer>
    </main>
  );
}
