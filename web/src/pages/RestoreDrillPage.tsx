import { EvidenceLinks } from "@/components/EvidenceLinks";
import {
  BACKUP_MANIFEST, COMPARISONS, DRILL_DATE, DRILL_FACTS, DRILL_LIMITS, DRILL_SOURCES, DRILL_STEPS, LEFT_OUT, LESSONS,
  RESTORE_MANIFEST,
} from "@/content/drill";
import "@/styles/record.css";
import "@/styles/drill.css";

/** The first Velero backup and restore: the dev environment's objects, restored beside the original and compared. */
export function RestoreDrillPage() {
  return (
    <main className="page shell">
      <section className="page-hero">
        <div>
          <p className="eyebrow">FIELD NOTES / RESTORE DRILL</p>
          <h1>Back up, restore beside it, compare.</h1>
          <p className="page-lede">
            A backup nobody has restored is a hope. Velero's first backup took the dev environment's objects; the restore
            put them into a scratch namespace next to the original, and each object was compared with the live one.
            Two things did not come back as they were, and both are written up below.
          </p>
        </div>
        <dl className="record-facts" aria-label="The drill in brief">
          {DRILL_FACTS.map((fact) => (
            <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>
          ))}
        </dl>
      </section>

      <section id="steps" className="scroll-mt-28" aria-label="Steps">
        <ol className="drill-steps">
          {DRILL_STEPS.map((step) => (
            <li key={step.id} id={step.id} className="scroll-mt-28">
              <p className="drill-time"><time dateTime={`${DRILL_DATE}T${step.time}Z`}>{step.time}</time> UTC</p>
              <h2>{step.title}</h2>
              <p>{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="compared" className="record-section scroll-mt-28" aria-labelledby="compared-title">
        <h2 id="compared-title" className="record-heading">What came back</h2>
        <p className="section-lede">Each restored object, compared with the live one in app-dev.</p>
        <table className="record-table">
          <thead>
            <tr><th scope="col">Object</th><th scope="col">Result</th><th scope="col">Detail</th></tr>
          </thead>
          <tbody>
            {COMPARISONS.map((item) => (
              <tr key={item.object}>
                <th scope="row">{item.object}</th>
                <td className={item.outcome === "Finding" ? "drill-finding" : undefined}>{item.outcome}</td>
                <td>{item.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section id="left-out" className="record-section scroll-mt-28" aria-labelledby="left-out-title">
        <h2 id="left-out-title" className="record-heading">Left out on purpose</h2>
        <dl className="record-pairs">
          {LEFT_OUT.map((item) => (
            <div key={item.what}>
              <dt>{item.what}</dt>
              <dd>{item.why}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="learned" className="record-section scroll-mt-28" aria-labelledby="learned-title">
        <h2 id="learned-title" className="record-heading">What it taught</h2>
        <ul className="record-limits drill-two">
          {LESSONS.map((lesson) => (
            <li key={lesson.title}>
              <h3>{lesson.title}</h3>
              <p>{lesson.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="manifests" className="record-section scroll-mt-28" aria-labelledby="manifests-title">
        <h2 id="manifests-title" className="record-heading">The two requests</h2>
        <p className="section-lede">As applied, apart from the labels that marked them as part of the drill.</p>
        <div className="drill-manifests">
          <figure>
            <figcaption>Backup</figcaption>
            <pre className="record-code">{BACKUP_MANIFEST}</pre>
          </figure>
          <figure>
            <figcaption>Restore</figcaption>
            <pre className="record-code">{RESTORE_MANIFEST}</pre>
          </figure>
        </div>
      </section>

      <section id="limits" className="record-section scroll-mt-28" aria-labelledby="limits-title">
        <h2 id="limits-title" className="record-heading">What this does not prove</h2>
        <ul className="record-limits drill-two">
          {DRILL_LIMITS.map((limit) => (
            <li key={limit.title}>
              <h3>{limit.title}</h3>
              <p>{limit.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <footer className="record-sources">
        <p className="subtle-note m-0">
          Run on <time dateTime={DRILL_DATE}>{DRILL_DATE}</time> between 13:50 and 13:53 UTC. The API servers were
          checked before each step and did not restart. The backup is kept for seven days; the schedules stay paused.
        </p>
        <EvidenceLinks items={DRILL_SOURCES} />
      </footer>
    </main>
  );
}
