import { Button } from "@/components/ui/button";
import {
  ADMISSION_LAYERS, ADMISSION_LIMITS, ADMISSION_RECORDED, ADMISSION_REQUESTS, ADMISSION_SOURCES,
} from "@/content/admission";
import type { Evidence } from "@/content/platform";
import "@/styles/record.css";
import "@/styles/admission.css";

function EvidenceLinks({ items }: { items: Evidence[] }) {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1">
      {items.map((item) => (
        <Button asChild variant="link" key={item.href}>
          {item.href.startsWith("https://")
            ? <a href={item.href} rel="noreferrer">{item.label} <span aria-hidden="true">↗</span></a>
            : <a href={item.href}>{item.label} <span aria-hidden="true">→</span></a>}
        </Button>
      ))}
    </div>
  );
}

function Lines({ lines }: { lines: string[] }) {
  return (
    <pre className="admission-code">
      {lines.map((line) => <span key={line}>{line}</span>)}
    </pre>
  );
}

const refused = ADMISSION_REQUESTS.filter((request) => request.verdict === "Refused").length;
const clean = ADMISSION_REQUESTS.filter((request) => request.verdict === "Admitted").length;
const warned = ADMISSION_REQUESTS.length - refused - clean;

/** What the cluster refuses and what it only warns about, shown with its own answers to four requests. */
export function AdmissionPage() {
  const { date, from, to } = ADMISSION_RECORDED;
  return (
    <main className="page shell">
      <section className="page-hero">
        <div>
          <p className="eyebrow">FIELD NOTES / ADMISSION</p>
          <h1>The cluster says no.</h1>
          <p className="page-lede">
            Four pods sent to the real cluster as server-side dry-runs: the API server ran every admission check and
            stored nothing. Two were refused, one was admitted cleanly, and one was admitted with five warnings. These
            are the cluster's own answers.
          </p>
        </div>
        <dl className="admission-facts" aria-label="The requests in brief">
          <div><dt>Sent</dt><dd>{ADMISSION_REQUESTS.length} dry-runs</dd></div>
          <div><dt>Refused</dt><dd>{refused}</dd></div>
          <div><dt>Admitted</dt><dd>{clean} cleanly, {warned} with warnings</dd></div>
          <div><dt>Recorded</dt><dd><time dateTime={date}>20 Dec 2026</time>, {from} to {to} UTC</dd></div>
        </dl>
      </section>

      <section id="requests" className="scroll-mt-28" aria-label="Requests">
        <ol className="admission-list">
          {ADMISSION_REQUESTS.map((request) => (
            <li
              id={request.id}
              key={request.id}
              className={`admission-request scroll-mt-28${request.verdict === "Refused" ? " is-refused" : ""}`}
            >
              <p className="admission-verdict">
                <strong>{request.verdict}</strong>
                <span>{request.namespace}</span>
              </p>
              <div>
                <h2>{request.title}</h2>
                <p className="admission-decided">Decided by: {request.decidedBy}</p>
              </div>
              <dl className="admission-fields">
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
            </li>
          ))}
        </ol>
      </section>

      <section id="layers" className="record-section scroll-mt-28" aria-labelledby="layers-title">
        <h2 id="layers-title" className="record-heading">Who checks what</h2>
        <p className="section-lede">
          Every check on the application namespaces. Only three refuse; the rest warn and leave a record, on purpose.
        </p>
        <table className="admission-table">
          <thead>
            <tr><th scope="col">Check</th><th scope="col">Runs in</th><th scope="col">On a violation</th><th scope="col">Where</th></tr>
          </thead>
          <tbody>
            {ADMISSION_LAYERS.map((layer) => (
              <tr key={layer.check} className={layer.action === "Deny" ? "is-deny" : undefined}>
                <th scope="row">{layer.check}</th>
                <td>{layer.runs}</td>
                <td>{layer.action}</td>
                <td>{layer.scope}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section id="limits" className="record-section scroll-mt-28" aria-labelledby="limits-title">
        <h2 id="limits-title" className="record-heading">What this does not prove</h2>
        <ul className="record-limits admission-limits">
          {ADMISSION_LIMITS.map((limit) => (
            <li key={limit.title}>
              <h3>{limit.title}</h3>
              <p>{limit.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <footer className="record-sources">
        <p className="subtle-note m-0">
          Sent with <code>kubectl create --dry-run=server</code> on <time dateTime={date}>{date}</time> between {from}{" "}
          and {to} UTC, one request at a time. A server-side dry-run passes every admission check and is never stored.
          The answers are quoted with line breaks added, the private registry's hostname replaced, and the parts marked
          … cut: a local file path, the webhook's internal name and the end of the digest.
        </p>
        <EvidenceLinks items={ADMISSION_SOURCES} />
      </footer>
    </main>
  );
}
