import { CASE_STUDIES, type CaseStudy } from "@/content/caseStudies";
import { PORTFOLIO_PROFILE } from "@/content/profile";
import { StudyVisual } from "./StudyVisual";
import "@/styles/portfolio.css";

export function StudyCards() {
  return (
    <div className="study-grid">
      {CASE_STUDIES.map((study, index) => <StudyCard key={study.id} study={study} index={index} />)}
    </div>
  );
}

function StudyCard({ study, index }: { study: CaseStudy; index: number }) {
  return (
    <article className="study-card">
      <div className="study-card__art">
        <span className="study-card__number">0{index + 1} / 03</span>
        <StudyVisual id={study.id} />
      </div>
      <div className="study-card__body">
        <p className="eyebrow">{study.category}</p>
        <h3>{study.title}</h3>
        <p className="study-card__summary">{study.summary}</p>
        <div className="study-card__metric"><strong>{study.metric}</strong><span>{study.metricLabel}</span></div>
        <a className="text-link" href={"/work/" + study.id} aria-label={"Read case study: " + study.title}>Read case study <span aria-hidden="true">→</span></a>
      </div>
    </article>
  );
}

export function SelectedWork() {
  return (
    <section id="selected-work" className="portfolio-section shell" aria-labelledby="selected-work-title">
      <div className="portfolio-heading">
        <div><p className="eyebrow">Engineering portfolio</p><h2 id="selected-work-title">Selected work.</h2></div>
        <p>Three projects from the lab, with the decisions, results and source behind each one.</p>
      </div>
      <StudyCards />
      <a className="text-link portfolio-explore" href="/explore">Explore the homelab <span aria-hidden="true">→</span></a>
    </section>
  );
}

const configuredEmail = ((import.meta.env.VITE_CONTACT_EMAIL as string | undefined) || PORTFOLIO_PROFILE.contactEmail).trim();
const contactEmail = configuredEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuredEmail) ? configuredEmail : undefined;

export function ContactPanel() {
  return (
    <section id="contact" className="portfolio-contact" aria-labelledby="contact-title">
      <div className="shell portfolio-contact__inner">
        <div>
          <p className="eyebrow">Get in touch</p>
          <h2 id="contact-title">Discuss a role with me.</h2>
          <p>Interested in my platform engineering work? I’d welcome a conversation about your team and the problems you’re solving.</p>
        </div>
        <div className="portfolio-contact__actions">
          {contactEmail && (
            <a className="button button-primary" href={"mailto:" + contactEmail + "?subject=" + encodeURIComponent("Platform engineering opportunity")}>
              Email about a role <span aria-hidden="true">→</span>
            </a>
          )}
          <a className={"button " + (contactEmail ? "button-quiet" : "button-primary")} href={PORTFOLIO_PROFILE.github} rel="noreferrer">
            GitHub profile <span aria-hidden="true">↗</span>
          </a>
          {!contactEmail && <p className="subtle-note">Explore my public profile and repositories.</p>}
        </div>
      </div>
    </section>
  );
}
