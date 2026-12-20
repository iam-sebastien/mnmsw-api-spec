import { Button } from "@/components/ui/button";
import { VERIFIED_ON } from "@/content/platform";
import { DECISIONS, NEXT_STEPS, NOT_THIS, RECORD_SOURCES, SMALL_DECISIONS, type Decision } from "@/content/record";
import "@/styles/record.css";

type DecisionField = keyof Omit<Decision, "id" | "title" | "evidence">;

const DECISION_FIELDS: [DecisionField, string][] = [
  ["chose", "Chose"],
  ["insteadOf", "Instead of"],
  ["why", "Why"],
  ["cost", "Cost"],
  ["elsewhere", "If it changed"],
];

/** Why the platform is built the way it is, what each choice costs, and where the lab stops. */
export function DecisionsPage() {
  return (
    <main className="page shell">
      <section className="page-hero">
        <div>
          <p className="eyebrow">FIELD NOTES / DECISIONS</p>
          <h1>Every choice has a cost.</h1>
          <p className="page-lede">
            Eight decisions that shaped the platform: what was chosen, what was turned down, and what it costs. The
            second half says where the lab stops, because knowing that is part of running it.
          </p>
        </div>
        <nav className="record-jump" aria-label="On this page">
          <a href="#decisions">Decisions</a>
          <a href="#smaller-calls">Smaller calls</a>
          <a href="#limits">Where the lab stops</a>
          <a href="#next">What comes next</a>
        </nav>
      </section>

      <section id="decisions" className="editorial-list scroll-mt-28" aria-label="Decisions">
        {DECISIONS.map((decision, index) => (
          <article id={decision.id} className="editorial-row scroll-mt-28" key={decision.id}>
            <span className="entry-index">{String(index + 1).padStart(2, "0")}</span>
            <h2>{decision.title}</h2>
            <div className="flex flex-col gap-4">
              <dl className="decision-fields">
                {DECISION_FIELDS.map(([field, label]) => decision[field] && (
                  <div key={field}>
                    <dt>{label}</dt>
                    <dd>{decision[field]}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex flex-wrap gap-x-5 gap-y-1">
                {decision.evidence.map((item) => (
                  <Button asChild variant="link" key={item.href}>
                    <a href={item.href} rel="noreferrer">{item.label} <span aria-hidden="true">↗</span></a>
                  </Button>
                ))}
              </div>
            </div>
          </article>
        ))}
      </section>

      <section id="smaller-calls" className="record-section scroll-mt-28" aria-labelledby="smaller-calls-title">
        <h2 id="smaller-calls-title" className="record-heading">Smaller calls</h2>
        <dl className="record-pairs">
          {SMALL_DECISIONS.map((item) => (
            <div key={item.decision}>
              <dt>{item.decision}</dt>
              <dd>{item.reason}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="limits" className="record-section scroll-mt-28" aria-labelledby="limits-title">
        <h2 id="limits-title" className="record-heading">Where the lab stops</h2>
        <p className="section-lede">
          This is a learning platform on one machine, run with production habits. These are the things it is not, as
          of <time dateTime={VERIFIED_ON}>{VERIFIED_ON}</time>.
        </p>
        <ul className="record-limits">
          {NOT_THIS.map((limit) => (
            <li key={limit.title}>
              <h3>{limit.title}</h3>
              <p>{limit.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="next" className="record-section scroll-mt-28" aria-labelledby="next-title">
        <h2 id="next-title" className="record-heading">What comes next, in order</h2>
        <ol className="record-next">
          {NEXT_STEPS.map((step) => (
            <li key={step.title}>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <footer className="record-sources">
        <p className="subtle-note m-0">
          Condensed from the platform repository's own records and checked against it on{" "}
          <time dateTime={VERIFIED_ON}>{VERIFIED_ON}</time>. The full versions:
        </p>
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          {RECORD_SOURCES.map((source) => (
            <Button asChild variant="link" key={source.href}>
              <a href={source.href} rel="noreferrer">{source.label} <span aria-hidden="true">↗</span></a>
            </Button>
          ))}
        </div>
      </footer>
    </main>
  );
}
