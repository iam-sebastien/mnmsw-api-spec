import { useState, type CSSProperties } from "react";
import { Checked, Figures, Next, PageHead, SectionDetail } from "@/components/page/parts";
import type { PlatformPage } from "@/content/platform";
import "@/styles/pages.css";
import "@/styles/platform-pages.css";

/** Kubernetes: the parts of the cluster as a stepped stack; the one you point at comes forward and explains itself. */
export function StackPage({ page }: { page: PlatformPage }) {
  const [active, setActive] = useState(0);
  const section = page.sections[active]!;
  return (
    <main className="pf shell">
      <PageHead title="Seven nodes," em="one cluster." />
      <Figures facts={page.facts} />
      <div className="stack">
        <ol className="stack__slabs" aria-label="Parts of the cluster">
          {page.sections.map((item, index) => (
            <li key={item.title} style={{ "--i": index } as CSSProperties}>
              <button type="button" aria-pressed={index === active} onClick={() => setActive(index)} onMouseEnter={() => setActive(index)}>
                <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>{item.title}
              </button>
            </li>
          ))}
        </ol>
        <div className="stack__panel" aria-live="polite">
          <h2>{section.title}</h2>
          <SectionDetail section={section} />
        </div>
      </div>
      <Checked />
      <Next href="/ci-cd" label="How a change gets in" />
    </main>
  );
}
