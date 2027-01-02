import { EvidenceLinks } from "@/components/EvidenceLinks";
import { Fold, Figures, Next, PageHead } from "@/components/page/parts";
import {
  BACKUP_MANIFEST, COMPARISONS, DRILL_DATE, DRILL_FACTS, DRILL_LIMITS, DRILL_SOURCES, DRILL_STEPS, LEFT_OUT, LESSONS,
  RESTORE_MANIFEST,
} from "@/content/drill";
import { INVENTORY_PATH } from "@/content/inventory";
import "@/styles/record.css";
import "@/styles/drill.css";
import "@/styles/pages.css";
import "@/styles/record-pages.css";

/** The first Velero backup and restore, as four steps on one rail; what was compared and what was left out is behind a fold. */
export function RestoreDrillPage() {
  return (
    <main className="pf shell">
      <PageHead title="Back up, restore beside it," em="compare." />
      <Figures facts={DRILL_FACTS} />

      <section id="steps" aria-label="Steps">
        <ol className="rail">
          {DRILL_STEPS.map((step) => (
            <li key={step.id} id={step.id}>
              <time dateTime={`${DRILL_DATE}T${step.time}Z`}>{step.time}</time> <small>UTC</small>
              <h2>{step.title}</h2>
              <details>
                <summary>What happened</summary>
                <p>{step.body}</p>
              </details>
            </li>
          ))}
        </ol>
      </section>

      <Fold id="compared" summary="What came back">
        <p className="fold-note">Each restored object, compared with the live one in app-dev.</p>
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
      </Fold>

      <Fold id="left-out" summary="Left out on purpose">
        <dl className="record-pairs">
          {LEFT_OUT.map((item) => (
            <div key={item.what}>
              <dt>{item.what}</dt>
              <dd>{item.why}</dd>
            </div>
          ))}
        </dl>
      </Fold>

      <Fold id="learned" summary="What it taught">
        <ul className="record-limits drill-two">
          {LESSONS.map((lesson) => (
            <li key={lesson.title}>
              <h3>{lesson.title}</h3>
              <p>{lesson.body}</p>
            </li>
          ))}
        </ul>
      </Fold>

      <Fold id="manifests" summary="The two requests">
        <p className="fold-note">As applied, apart from the labels that marked them as part of the drill.</p>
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
      </Fold>

      <Fold id="limits" summary="What this does not prove">
        <ul className="record-limits drill-two">
          {DRILL_LIMITS.map((limit) => (
            <li key={limit.title}>
              <h3>{limit.title}</h3>
              <p>{limit.body}</p>
            </li>
          ))}
        </ul>
        <p className="fold-note">
          Run on <time dateTime={DRILL_DATE}>{DRILL_DATE}</time> between 13:50 and 13:53 UTC. The API servers were checked
          before each step and did not restart. The backup is kept for seven days; the schedules stay paused.
        </p>
        <EvidenceLinks items={DRILL_SOURCES} />
      </Fold>

      <Next href={INVENTORY_PATH} label="Everything it runs, live" />
    </main>
  );
}
