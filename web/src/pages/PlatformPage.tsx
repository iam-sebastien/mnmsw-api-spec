import { GlassSurface } from "@/components/GlassSurface";
import { StatusPanel } from "@/components/StatusPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { VERIFIED_ON, type PlatformPage as PlatformPageData } from "@/content/platform";
import type { usePublicStatus } from "@/hooks/usePublicStatus";

interface PlatformPageProps {
  page: PlatformPageData;
  status: ReturnType<typeof usePublicStatus>;
}

/** Kubernetes, CI/CD & GitOps, DevSecOps and Observability: the same layout, fed by content/platform.ts. */
export function PlatformPage({ page, status }: PlatformPageProps) {
  return (
    <main className="page shell">
      <section className="page-hero">
        <div>
          <p className="eyebrow">{page.eyebrow}</p>
          <h1>{page.title}</h1>
          <p className="page-lede">{page.lede}</p>
        </div>
        <div className="page-status">
          <StatusPanel status={status.status} checkedAt={status.checked_at} stale={status.stale} />
          {status.loading && <p className="subtle-note" role="status">Checking live status…</p>}
        </div>
      </section>

      <ul className="m-0 mb-14 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-3" aria-label="Key facts">
        {page.facts.map((fact) => (
          <li key={fact.label}>
            <GlassSurface className="fact-surface">
              <span className="block text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{fact.label}</span>
              <strong className="mt-3 block font-serif text-3xl font-normal tracking-tight">{fact.value}</strong>
            </GlassSurface>
          </li>
        ))}
      </ul>

      <section className="editorial-list" aria-label={`${page.navLabel} details`}>
        {page.sections.map((section, index) => (
          <article className="editorial-row" key={section.title}>
            <span className="entry-index">{String(index + 1).padStart(2, "0")}</span>
            <h2>{section.title}</h2>
            <div className="flex flex-col gap-3">
              <p>{section.body}</p>
              {section.scope && (
                <p className="flex items-start gap-2">
                  <Badge variant="outline">Scope</Badge>
                  <span>{section.scope}</span>
                </p>
              )}
              <div className="flex flex-wrap gap-x-5 gap-y-1">
                {section.evidence.map((item) => (
                  <Button asChild variant="link" key={item.href + item.label}>
                    <a href={item.href} rel="noreferrer">{item.label} <span aria-hidden="true">↗</span></a>
                  </Button>
                ))}
              </div>
              {section.follow && (
                <a className="text-link" href={section.follow.href}>{section.follow.label} →</a>
              )}
            </div>
          </article>
        ))}
      </section>

      <p className="subtle-note mt-8">
        Checked against the public repositories and, read-only, the running cluster on{" "}
        <time dateTime={VERIFIED_ON}>{VERIFIED_ON}</time>. This page is an architecture reference, not live status.
      </p>
    </main>
  );
}
