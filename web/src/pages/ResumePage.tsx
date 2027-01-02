import { Figures, Next, PageHead } from "@/components/page/parts";
import { PORTFOLIO_PROFILE } from "@/content/profile";
import {
  RESUME_ADDRESS, RESUME_EDUCATION, RESUME_FIGURES, RESUME_HEAD, RESUME_PROJECT, RESUME_ROLES, RESUME_SKILLS,
  RESUME_SUMMARY, type ResumeRole,
} from "@/content/resume";
import "@/styles/pages.css";
import "@/styles/resume.css";

function Role({ entry }: { entry: ResumeRole }) {
  return (
    <li className="resume-role" id={entry.id}>
      <div className="resume-role__when">
        <strong>{entry.company}</strong>
        <span>{entry.when}</span>
      </div>
      <div className="resume-role__body">
        <h3>{entry.role}</h3>
        <ul>{entry.bullets.map((line) => <li key={line}>{line}</li>)}</ul>
        {entry.technologies && <p className="resume-role__tech"><b>Technologies</b> {entry.technologies}</p>}
        {entry.follow && <a className="text-link" href={entry.follow.href}>{entry.follow.label} →</a>}
      </div>
    </li>
  );
}

/** The owner's resume, as supplied; no phone number or email address (see content/resume.ts). */
export function ResumePage() {
  return (
    <main className="pf shell resume-page">
      <PageHead title={RESUME_HEAD.name} em={RESUME_HEAD.title} />
      <p className="resume-meta">
        <span>{RESUME_ADDRESS}</span>
        <a href={PORTFOLIO_PROFILE.github} rel="noreferrer">github.com/iam-sebastien <span aria-hidden="true">↗</span></a>
      </p>
      <Figures facts={RESUME_FIGURES} />
      <p className="resume-focus">{RESUME_HEAD.focus}</p>
      <p className="resume-summary">{RESUME_SUMMARY}</p>

      <section aria-labelledby="resume-experience">
        <h2 id="resume-experience" className="resume-label">Experience</h2>
        <ol className="resume-roles">{RESUME_ROLES.map((entry) => <Role key={entry.id} entry={entry} />)}</ol>
      </section>

      <section aria-labelledby="resume-project">
        <h2 id="resume-project" className="resume-label">Platform engineering project</h2>
        <ol className="resume-roles"><Role entry={RESUME_PROJECT} /></ol>
      </section>

      <section aria-labelledby="resume-skills">
        <h2 id="resume-skills" className="resume-label">Technical skills</h2>
        <dl className="resume-skills">
          {RESUME_SKILLS.map((skill) => (
            <div key={skill.group} className="resume-skill"><dt>{skill.group}</dt><dd>{skill.items}</dd></div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="resume-education">
        <h2 id="resume-education" className="resume-label">Education</h2>
        <p className="resume-education"><strong>{RESUME_EDUCATION.award}</strong>, {RESUME_EDUCATION.school} <span>{RESUME_EDUCATION.when}</span></p>
      </section>

      <Next href="/environment" label="Explore the environment" />
    </main>
  );
}
