import type { PublicApplication } from "@/api/status";
import { EvidenceLinks } from "@/components/EvidenceLinks";
import type { usePublicStatus } from "@/hooks/usePublicStatus";
import {
  INVENTORY_LIMITS, INVENTORY_SOURCES, PROJECTS, READING, noteFor,
} from "@/content/inventory";
import "@/styles/record.css";
import "@/styles/inventory.css";

type Status = ReturnType<typeof usePublicStatus>;

interface Group {
  id: string;
  title: string;
  body?: string;
  applications: PublicApplication[];
}

/** Known projects first, in the order PROJECTS lists them, then any other project, then applications without one. */
function groups(applications: PublicApplication[]): Group[] {
  const byProject = new Map<string, PublicApplication[]>();
  for (const application of applications) {
    const key = application.project ?? "";
    byProject.set(key, [...(byProject.get(key) ?? []), application]);
  }
  const known = Object.keys(PROJECTS).filter((key) => byProject.has(key));
  const other = [...byProject.keys()].filter((key) => key !== "" && !(key in PROJECTS)).sort();
  const ordered = [...known, ...other, ...(byProject.has("") ? [""] : [])];
  return ordered.map((key) => ({
    id: key ? `project-${key}` : "project-none",
    title: PROJECTS[key]?.title ?? (key || "No project"),
    body: PROJECTS[key]?.body,
    applications: byProject.get(key) ?? [],
  }));
}

function readAt(checkedAt: string | null): string {
  if (!checkedAt) return "not yet";
  const time = new Date(checkedAt);
  return Number.isFinite(time.getTime()) ? `${time.toISOString().slice(11, 19)} UTC` : "not yet";
}

function ApplicationTable({ group }: { group: Group }) {
  return (
    <table className="record-table inventory-table" aria-labelledby={`${group.id}-title`}>
      <thead>
        <tr>
          <th scope="col">Application</th>
          <th scope="col">Namespace</th>
          <th scope="col">Sync</th>
          <th scope="col">Health</th>
          <th scope="col">Applies changes</th>
        </tr>
      </thead>
      <tbody>
        {group.applications.flatMap((application) => {
          const note = noteFor(application);
          const row = (
            <tr key={application.name}>
              <th scope="row">{application.name}</th>
              <td>{application.namespace ?? "none set"}</td>
              <td className={application.sync === "Synced" ? undefined : "is-alert"}>{application.sync}</td>
              <td className={application.health === "Healthy" ? undefined : "is-alert"}>{application.health}</td>
              <td>{application.auto ? "Automatically" : "By hand"}</td>
            </tr>
          );
          if (!note) return [row];
          return [row, (
            <tr key={`${application.name}-note`} className="inventory-note">
              <td colSpan={5}>
                {note.text}{" "}
                {note.link && <a className="text-link" href={note.link.href}>{note.link.label} →</a>}
              </td>
            </tr>
          )];
        })}
      </tbody>
    </table>
  );
}

/** Every Argo CD application with its live sync and health, read through the same path as the home page status. */
export function InventoryPage({ status }: { status: Status }) {
  const applications = status.applications ?? [];
  const synced = applications.filter((application) => application.sync === "Synced").length;
  const healthy = applications.filter((application) => application.health === "Healthy").length;
  const live = applications.length > 0;

  return (
    <main className="page shell">
      <section className="page-hero">
        <div>
          <p className="eyebrow">FIELD NOTES / INVENTORY</p>
          <h1>Everything Argo CD runs, right now.</h1>
          <p className="page-lede">
            Each row is an Argo CD application: a part of the platform declared in Git and kept in step with it. The list
            and its states are read live from Argo CD's metrics, through the same read-only path as the status on the
            home page. Nothing here is typed by hand, and nothing that is not green is hidden.
          </p>
        </div>
        <dl className="record-facts" aria-label="The list in brief">
          <div><dt>Applications</dt><dd>{live ? applications.length : "–"}</dd></div>
          <div><dt>Synced</dt><dd>{live ? `${synced} of ${applications.length}` : "–"}</dd></div>
          <div><dt>Healthy</dt><dd>{live ? `${healthy} of ${applications.length}` : "–"}</dd></div>
          <div>
            <dt>Read at</dt>
            <dd>{readAt(status.checked_at)}{live && status.stale ? ", out of date" : ""}</dd>
          </div>
        </dl>
      </section>

      <section id="applications" className="scroll-mt-28" aria-label="Applications">
        {status.loading && !live && <p className="subtle-note" role="status">Reading the live list…</p>}
        {!status.loading && !live && (
          <div className="inventory-empty" role="status">
            <h2>The live list is unavailable right now.</h2>
            <p>
              The site could not read Argo CD's metrics, so it shows nothing rather than an old list. The applications
              are declared in Git, one file each.
            </p>
            <EvidenceLinks items={INVENTORY_SOURCES.slice(0, 1)} />
          </div>
        )}
        {live && groups(applications).map((group) => (
          <div key={group.id} id={group.id} className="inventory-group scroll-mt-28">
            <div className="inventory-group-head">
              <h2 id={`${group.id}-title`}>{group.title}</h2>
              <p>{group.applications.length} applications{group.body ? `. ${group.body}` : ""}</p>
            </div>
            <ApplicationTable group={group} />
          </div>
        ))}
      </section>

      <section id="reading" className="record-section scroll-mt-28" aria-labelledby="reading-title">
        <h2 id="reading-title" className="record-heading">How to read it</h2>
        <dl className="record-pairs">
          {READING.map((item) => (
            <div key={item.term}>
              <dt>{item.term}</dt>
              <dd>{item.body}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="limits" className="record-section scroll-mt-28" aria-labelledby="limits-title">
        <h2 id="limits-title" className="record-heading">What it does not show</h2>
        <ul className="record-limits">
          {INVENTORY_LIMITS.map((limit) => (
            <li key={limit.title}>
              <h3>{limit.title}</h3>
              <p>{limit.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <footer className="record-sources">
        <p className="subtle-note m-0">
          The list comes from <code>/api/public/status</code>, which passes on only each application's name, project,
          namespace, sync and health states and sync setting. The page asks again every 30 seconds.
        </p>
        <EvidenceLinks items={INVENTORY_SOURCES} />
      </footer>
    </main>
  );
}
