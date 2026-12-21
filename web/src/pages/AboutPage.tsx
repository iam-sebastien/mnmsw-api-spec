import { BrandMark } from "@/components/LiquidLogo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SKILLS, SUMMARY } from "@/content/hiring";
import { VERIFIED_ON } from "@/content/platform";
import { TourGrid } from "@/components/TourGrid";
import "@/styles/record.css";

const REPOSITORIES = [
  { label: "Application, pipeline and this site", href: "https://github.com/iam-sebastien/mnmsw-api-spec" },
  { label: "Platform and environments (GitOps)", href: "https://github.com/iam-sebastien/mnmsw-k8s" },
];

export function AboutPage({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <main className="page shell">
      <section className="page-hero">
        <div>
          <p className="eyebrow">ABOUT THE LAB</p>
          <h1>A homelab run like production.</h1>
          <p className="page-lede">
            Platform Engineering Lab is a working Kubernetes platform and the delivery pipeline around it, built to be
            inspected. If you are hiring, this page is the short route through it: what it shows, where to check each
            skill, and a tour for the time you have.
          </p>
        </div>
        <div className="about-mark" aria-hidden="true">
          <BrandMark live reducedMotion={reducedMotion} size={200} className="about-mark__inner" />
        </div>
      </section>

      <section id="summary" className="record-section about-summary" aria-labelledby="summary-title">
        <h2 id="summary-title" className="record-heading">In thirty seconds</h2>
        <ul>
          {SUMMARY.map((line) => <li key={line}>{line}</li>)}
        </ul>
      </section>

      <section id="skills" className="record-section" aria-labelledby="skills-title">
        <h2 id="skills-title" className="record-heading">Skills, and where to check them</h2>
        <p className="section-lede">Each row names the work, a page here that explains it, and the files that prove it.</p>
        <table className="skills-table">
          <thead>
            <tr>
              <th scope="col">Skill</th>
              <th scope="col">What the lab shows</th>
              <th scope="col">Read</th>
              <th scope="col">Check the source</th>
            </tr>
          </thead>
          <tbody>
            {SKILLS.map((skill) => (
              <tr key={skill.skill}>
                <th scope="row">{skill.skill}</th>
                <td>{skill.shown}</td>
                <td><a className="text-link" href={skill.page.href}>{skill.page.label}</a></td>
                <td>
                  <a className="text-link" href={skill.source.href} rel="noreferrer">
                    {skill.source.label} <span aria-hidden="true">↗</span>
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section id="tours" className="record-section" aria-labelledby="tours-title">
        <h2 id="tours-title" className="record-heading">A tour for the time you have</h2>
        <TourGrid />
        <div className="about-hiring-callout">
          <div>
            <p className="eyebrow">One view for hiring</p>
            <p className="section-lede">The public resources in one place, plus how invited reviewers open the private operations view and the Keycloak-gated Homepage.</p>
          </div>
          <a className="button button-quiet" href="/hiring">Open the hiring view <span aria-hidden="true">→</span></a>
        </div>
      </section>

      <section className="record-section" aria-labelledby="site-title">
        <h2 id="site-title" className="record-heading">About this site</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>What is real</CardTitle></CardHeader>
            <CardContent>
              Everything described on these pages exists in the public repositories and was checked against the
              running cluster on <time dateTime={VERIFIED_ON}>{VERIFIED_ON}</time>. Where something is only partly done,
              such as the service mesh, off-host backups or the private dashboard's identity setup, the page says so.
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>What is not here</CardTitle></CardHeader>
            <CardContent>
              No internal hostnames, addresses or node names, no live resource inventory, and no administration
              interfaces. The detailed operations view is private: it is reachable only on the tailnet and needs a
              Keycloak sign-in with a read-only role.
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>How to check it</CardTitle></CardHeader>
            <CardContent className="flex flex-col items-start gap-2">
              {REPOSITORIES.map((repository) => (
                <Button asChild variant="link" key={repository.href}>
                  <a href={repository.href} rel="noreferrer">{repository.label} <span aria-hidden="true">↗</span></a>
                </Button>
              ))}
              <Button asChild variant="link">
                <a href="/decisions">Decisions, and where the lab stops</a>
              </Button>
              <Button asChild variant="link">
                <a href="/journal">Engineering Journal: changes, incidents and the reasons for them</a>
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Who runs it</CardTitle></CardHeader>
            <CardContent className="flex flex-col items-start gap-2">
              <p className="m-0">Built and operated by the GitHub user iam-sebastien.</p>
              <Button asChild variant="link">
                <a href="https://github.com/iam-sebastien" rel="noreferrer">github.com/iam-sebastien <span aria-hidden="true">↗</span></a>
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  );
}
