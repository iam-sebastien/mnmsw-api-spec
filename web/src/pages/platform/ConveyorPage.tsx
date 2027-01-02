import { Checked, Figures, Next, PageHead, SectionDetail } from "@/components/page/parts";
import { RUN_PATH } from "@/content/run";
import type { PlatformPage } from "@/content/platform";
import "@/styles/pages.css";
import "@/styles/platform-pages.css";

/** CI/CD: one row of steps that scrolls sideways, as a line of work passing by. */
export function ConveyorPage({ page }: { page: PlatformPage }) {
  return (
    <main className="pf">
      <div className="shell"><PageHead title="Build once." em="Promote the digest." /><Figures facts={page.facts} /></div>
      <section className="belt" aria-label="The delivery steps, scroll sideways">
        <ol>
          {page.sections.map((section, index) => (
            <li key={section.title}>
              <span className="belt__no" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              <h2>{section.title}</h2>
              <details>
                <summary>Details</summary>
                <SectionDetail section={section} />
              </details>
            </li>
          ))}
          <li className="belt__end">
            <h2>See one run.</h2>
            <a className="button button-primary" href={RUN_PATH}>Follow a real build <span aria-hidden="true">→</span></a>
          </li>
        </ol>
      </section>
      <div className="shell"><Checked /><Next href="/devsecops" label="What guards it" /></div>
    </main>
  );
}
