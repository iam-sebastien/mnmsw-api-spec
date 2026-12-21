import { ContactPanel, StudyCards } from "@/components/portfolio/PortfolioSections";
import { StudyVisual } from "@/components/portfolio/StudyVisual";
import type { CaseStudy } from "@/content/caseStudies";
import "@/styles/portfolio.css";

export function WorkPage() {
  return (
    <main className="portfolio-page">
      <div className="shell">
        <header className="portfolio-page__intro">
          <p className="eyebrow">Platform engineering portfolio</p>
          <h1>Selected work.</h1>
          <p>Explore the platform, delivery and observability work I built in my homelab. Each case study includes the reasoning, results and links to the source.</p>
        </header>
        <StudyCards headingLevel={2} />
      </div>
      <ContactPanel />
    </main>
  );
}

export function CaseStudyPage({ study }: { study: CaseStudy }) {
  return (
    <main className="portfolio-page">
      <article className="shell case-page">
        <a className="text-link case-page__back" href="/work">← All selected work</a>
        <header className="case-page__header">
          <div>
            <p className="eyebrow">{study.category} · Case study</p>
            <h1>{study.title}</h1>
            <p>{study.summary}</p>
            <ul className="case-page__tools" aria-label="Technologies">{study.tools.map((tool) => <li key={tool}>{tool}</li>)}</ul>
          </div>
          <div className="case-page__art">
            <StudyVisual id={study.id} />
            <div className="study-card__metric"><strong>{study.metric}</strong><span>{study.metricLabel}</span></div>
          </div>
        </header>
        <div className="case-page__sections">
          {[
            ["The challenge", study.challenge],
            ["What I built", study.contribution],
            ["Decision and tradeoff", study.decision],
            ["Result", study.result],
            ["Scope and limits", study.scope],
          ].map(([title, body]) => (
            <section className="case-page__section" key={title}>
              <h2>{title}</h2><p>{body}</p>
            </section>
          ))}
        </div>
        <section className="case-page__evidence" aria-labelledby="evidence-title">
          <h2 id="evidence-title">Check the work.</h2>
          <div>
            <a className="button button-primary" href={study.detailHref}>{study.detailLabel} <span aria-hidden="true">→</span></a>
            <a className="button button-quiet" href={study.sourceHref} rel="noreferrer">{study.sourceLabel} <span aria-hidden="true">↗</span></a>
          </div>
        </section>
      </article>
      <ContactPanel />
    </main>
  );
}
