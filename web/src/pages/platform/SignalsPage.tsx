import type { CSSProperties } from "react";
import { Checked, Figures, Next, PageHead, SectionDetail } from "@/components/page/parts";
import type { PlatformPage } from "@/content/platform";
import type { usePublicStatus } from "@/hooks/usePublicStatus";
import "@/styles/pages.css";
import "@/styles/platform-pages.css";

/** Observability: a ring of what the public feed says is healthy right now, over the five things that watch it. */
export function SignalsPage({ page, status }: { page: PlatformPage; status: ReturnType<typeof usePublicStatus> }) {
  const applications = status.applications ?? [];
  const healthy = applications.filter((application) => application.health === "Healthy").length;
  const live = applications.length > 0;
  const share = live ? Math.round((healthy / applications.length) * 100) : 0;
  return (
    <main className="pf shell">
      <PageHead title="Watch what is" em="actually running." />
      <div className="signals">
        <div className="signals__ring" style={{ "--p": share } as CSSProperties} role="img"
          aria-label={live ? `${healthy} of ${applications.length} applications healthy` : "Live health is not available"}>
          <strong>{live ? `${healthy}/${applications.length}` : "–"}</strong>
          <span>{live ? "healthy now" : "feed unavailable"}</span>
        </div>
        <Figures facts={page.facts} />
      </div>
      <ul className="tiles">
        {page.sections.map((section) => (
          <li key={section.title}>
            <h2>{section.title}</h2>
            <details>
              <summary>Details</summary>
              <SectionDetail section={section} />
            </details>
          </li>
        ))}
      </ul>
      <Checked />
      <Next href="/live" label="See it live" />
    </main>
  );
}
