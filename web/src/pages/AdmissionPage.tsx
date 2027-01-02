import { EvidenceLinks } from "@/components/EvidenceLinks";
import { FactList, Fold, Next, PageHead } from "@/components/page/parts";
import {
  ADMISSION_LAYERS, ADMISSION_LIMITS, ADMISSION_RECORDED, ADMISSION_REQUESTS, ADMISSION_SOURCES,
} from "@/content/admission";
import { RUN_PATH } from "@/content/run";
import "@/styles/record.css";
import "@/styles/admission.css";
import "@/styles/pages.css";
import "@/styles/record-pages.css";

function Lines({ lines }: { lines: string[] }) {
  return (
    <pre className="record-code">
      {lines.map((line) => <span key={line}>{line}</span>)}
    </pre>
  );
}

const refused = ADMISSION_REQUESTS.filter((request) => request.verdict === "Refused").length;
const clean = ADMISSION_REQUESTS.filter((request) => request.verdict === "Admitted").length;
const warned = ADMISSION_REQUESTS.length - refused - clean;

/** Four requests go to the cluster. The admitted ones dock; the refused ones stop short. The cluster's own answers are one fold away. */
export function AdmissionPage() {
  const { date, from, to } = ADMISSION_RECORDED;
  return (
    <main className="pf shell">
      <PageHead title="The cluster" em="says no." />
      <FactList label="The requests in brief" facts={[
        { label: "Sent", value: `${ADMISSION_REQUESTS.length} dry-runs` },
        { label: "Refused", value: String(refused) },
        { label: "Admitted", value: `${clean} cleanly, ${warned} with warnings` },
      ]} />

      <section id="requests" aria-label="Requests">
        <ol className="dock">
          {ADMISSION_REQUESTS.map((request) => (
            <li id={request.id} key={request.id} className={`dock__card${request.verdict === "Refused" ? " is-refused" : ""}`}>
              <p className="dock__head">
                <span className="dock__mark" aria-hidden="true">{request.verdict === "Refused" ? "×" : "✓"}</span>
                <strong className="dock__verdict">{request.verdict}</strong>
                <span>{request.namespace}</span>
              </p>
              <h2>{request.title}</h2>
              <p className="dock__by">Decided by: {request.decidedBy}</p>
              <Fold openFor={request.id} summary="The request and the answer">
                <dl>
                  <div>
                    <dt>Sent, the lines that matter</dt>
                    <dd><Lines lines={request.sent} /></dd>
                  </div>
                  <div>
                    <dt>The cluster's answer</dt>
                    <dd><Lines lines={request.answer} /></dd>
                  </div>
                  <div>
                    <dt>Why</dt>
                    <dd>
                      <p>{request.why}</p>
                      <EvidenceLinks items={request.evidence} />
                    </dd>
                  </div>
                </dl>
              </Fold>
            </li>
          ))}
        </ol>
      </section>

      <Fold id="layers" summary="Who checks what">
        <p className="fold-note">Every check on the application namespaces. Only three refuse; the rest warn and leave a record, on purpose.</p>
        <table className="record-table">
          <thead>
            <tr><th scope="col">Check</th><th scope="col">Runs in</th><th scope="col">On a violation</th><th scope="col">Where</th></tr>
          </thead>
          <tbody>
            {ADMISSION_LAYERS.map((layer) => (
              <tr key={layer.check} className={layer.action === "Deny" ? "is-deny" : undefined}>
                <th scope="row">{layer.check}</th>
                <td>{layer.runs}</td>
                <td className={layer.action === "Deny" ? "is-alert" : undefined}>{layer.action}</td>
                <td>{layer.scope}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Fold>

      <Fold id="limits" summary="What this does not prove">
        <ul className="record-limits admission-limits">
          {ADMISSION_LIMITS.map((limit) => (
            <li key={limit.title}>
              <h3>{limit.title}</h3>
              <p>{limit.body}</p>
            </li>
          ))}
        </ul>
        <p className="fold-note">
          Sent with <code>kubectl create --dry-run=server</code> on <time dateTime={date}>{date}</time> between {from} and{" "}
          {to} UTC, one request at a time. A server-side dry-run passes every admission check and is never stored. The
          answers are quoted with line breaks added, the private registry's hostname replaced, and the parts marked …
          cut: a local file path, the webhook's internal name and the end of the digest.
        </p>
        <EvidenceLinks items={ADMISSION_SOURCES} />
      </Fold>

      <Next href={RUN_PATH} label="One real build" />
    </main>
  );
}
