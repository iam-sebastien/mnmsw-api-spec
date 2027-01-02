import type { PublicApplication } from "@/api/status";
import { EvidenceLinks } from "@/components/EvidenceLinks";
import { FactList, Fold, Next, PageHead } from "@/components/page/parts";
import type { usePublicStatus } from "@/hooks/usePublicStatus";
import {
  INVENTORY_LIMITS, INVENTORY_SOURCES, PROJECTS, READING, noteFor,
} from "@/content/inventory";
import "@/styles/record.css";
import "@/styles/inventory.css";
import "@/styles/pages.css";
import "@/styles/record-pages.css";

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

function Wall({ group }: { group: Group }) {
  return (
    <ul className="wall" aria-labelledby={`${group.id}-title`}>
      {group.applications.map((application) => {
        const alert = application.sync !== "Synced" || application.health !== "Healthy";
        return (
          <li key={application.name} className={alert ? "is-alert" : undefined}>
            <strong>{application.name}</strong>
            <span className={alert ? "is-alert-text" : undefined}>{application.sync} · {application.health}</span>
            <span>{application.namespace ?? "none set"} · {application.auto ? "Automatic" : "By hand"}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Every Argo CD application with its live sync and health, read through the same path as the home page status. */
export function InventoryPage({ status }: { status: Status }) {
  const applications = status.applications ?? [];
  const synced = applications.filter((application) => application.sync === "Synced").length;
  const healthy = applications.filter((application) => application.health === "Healthy").length;
  const live = applications.length > 0;
  const notes = applications.flatMap((application) => {
    const note = noteFor(application);
    return note ? [{ application, note }] : [];
  });

  return (
    <main className="pf shell">
      <PageHead title="Everything it runs," em="right now." />
      <FactList label="The list in brief" facts={[
        { label: "Applications", value: live ? String(applications.length) : "–" },
        { label: "Synced", value: live ? `${synced} of ${applications.length}` : "–" },
        { label: "Healthy", value: live ? `${healthy} of ${applications.length}` : "–" },
        { label: "Read at", value: `${readAt(status.checked_at)}${live && status.stale ? ", out of date" : ""}` },
      ]} />

      <section id="applications" aria-label="Applications">
        {status.loading && !live && <p className="subtle-note" role="status">Reading the live list…</p>}
        {!status.loading && !live && (
          <div className="wall-empty" role="status">
            <h2>The live list is unavailable right now.</h2>
            <p>The site could not read Argo CD's metrics, so it shows nothing rather than an old list.</p>
            <EvidenceLinks items={INVENTORY_SOURCES.slice(0, 1)} />
          </div>
        )}
        {live && groups(applications).map((group) => (
          <div key={group.id} id={group.id} className="wall-group">
            <h2 id={`${group.id}-title`}>{group.title}</h2>
            <p>{group.applications.length} applications</p>
            <Wall group={group} />
          </div>
        ))}
        {notes.map(({ application, note }) => (
          <p className="wall-note" key={application.name}>
            <strong>{application.name}:</strong> {note.text}{" "}
            {note.link && <a href={note.link.href}>{note.link.label} →</a>}
          </p>
        ))}
      </section>

      <Fold id="reading" summary="How to read it">
        <dl className="record-pairs">
          {READING.map((item) => (
            <div key={item.term}>
              <dt>{item.term}</dt>
              <dd>{item.body}</dd>
            </div>
          ))}
        </dl>
      </Fold>

      <Fold id="limits" summary="What it does not show">
        <ul className="record-limits">
          {INVENTORY_LIMITS.map((limit) => (
            <li key={limit.title}>
              <h3>{limit.title}</h3>
              <p>{limit.body}</p>
            </li>
          ))}
        </ul>
        <p className="fold-note">
          The list comes from <code>/api/public/status</code>, which passes on only each application's name, project,
          namespace, sync and health states and sync setting. The page asks again every 30 seconds.
        </p>
        <EvidenceLinks items={INVENTORY_SOURCES} />
      </Fold>

      <Next href="/live" label="See it as a constellation" />
    </main>
  );
}
