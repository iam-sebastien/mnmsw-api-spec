import { Checked, Figures, Next, PageHead, SectionDetail } from "@/components/page/parts";
import { ADMISSION_PATH } from "@/content/admission";
import type { PlatformPage } from "@/content/platform";
import "@/styles/pages.css";
import "@/styles/platform-pages.css";

/** DevSecOps: the checks a change passes, as gates along one line, alternating sides. */
export function GatesPage({ page }: { page: PlatformPage }) {
  return (
    <main className="pf shell">
      <PageHead title="Every gate," em="in order." />
      <Figures facts={page.facts} />
      <ol className="gates">
        {page.sections.map((section, index) => (
          <li key={section.title}>
            <span className="gates__node" aria-hidden="true">{index + 1}</span>
            <div className="gates__card">
              <h2>{section.title}</h2>
              <details>
                <summary>Details</summary>
                <SectionDetail section={section} />
              </details>
            </div>
          </li>
        ))}
      </ol>
      <p className="pf-aside"><a className="button button-quiet" href={ADMISSION_PATH}>Watch the cluster refuse a deploy <span aria-hidden="true">→</span></a></p>
      <Checked />
      <Next href="/observability" label="How it is watched" />
    </main>
  );
}
