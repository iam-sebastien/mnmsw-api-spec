import { BrandMark } from "@/components/LiquidLogo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { VERIFIED_ON } from "@/content/platform";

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
            inspected. The source for both is public, and every page here links to it.
          </p>
        </div>
        <div className="about-mark" aria-hidden="true">
          <BrandMark live reducedMotion={reducedMotion} size={200} className="about-mark__inner" />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>What is real</CardTitle></CardHeader>
          <CardContent>
            Everything described on these pages exists in the public repositories and was checked against the running
            cluster on <time dateTime={VERIFIED_ON}>{VERIFIED_ON}</time>. Where something is only partly done, such as
            the service mesh, off-host backups or the private dashboard's identity setup, the page says so.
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
              <a href="/journal">Engineering Journal: changes and the reasons for them</a>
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
    </main>
  );
}
