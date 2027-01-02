import { BRAND } from "@/brand/brand";
import { GetInTouch } from "@/components/page/GetInTouch";
import { Fold, Next, PageHead } from "@/components/page/parts";
import { SKILLS, SUMMARY } from "@/content/hiring";
import "@/styles/pages.css";
import "@/styles/record-pages.css";

/** The summary's first sentences: one line for each of the three things the lab is. */
const CHAPTERS = SUMMARY.slice(0, 3).map((line) => line.split(/(?<=\.)\s/)[0]!);

export function AboutPage() {
  return (
    <main className="pf shell">
      <PageHead title="A homelab" em="run like production." />
      <ol className="chapters" aria-label="In thirty seconds">
        {CHAPTERS.map((line, index) => (
          <li key={line}>
            <span className="chapters__no" aria-hidden="true">0{index + 1}</span>
            <p>{line}</p>
          </li>
        ))}
      </ol>

      <Fold id="skills" summary="Skills, and where to check them">
        <ul className="skills-list">
          {SKILLS.map((skill) => (
            <li key={skill.skill}>
              <strong>{skill.skill}</strong>
              {skill.page ? <a href={skill.page.href}>{skill.page.label}</a> : <span />}
              <a href={skill.source.href} rel="noreferrer">{skill.source.label} <span aria-hidden="true">↗</span></a>
            </li>
          ))}
        </ul>
      </Fold>

      <p className="about-by">
        {BRAND.authorLine}.{" "}
        <a href="https://github.com/iam-sebastien" rel="noreferrer">github.com/iam-sebastien <span aria-hidden="true">↗</span></a>
      </p>
      <GetInTouch />
      <Next href="/environment" label="Explore the environment" />
    </main>
  );
}
