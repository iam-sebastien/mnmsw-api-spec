import { StatusPanel } from "@/components/StatusPanel";
import { LayerCarousel } from "@/components/home/LayerCarousel";
import { PipelineWalk } from "@/components/home/PipelineWalk";
import { PromotionFlow } from "@/components/home/PromotionFlow";
import { ACCESS, PILLARS } from "@/content/home";
import { JOURNAL_ENTRIES, formatEntryDate } from "@/content/journal";
import { PLATFORM_PAGES } from "@/content/platform";
import { HeroGradient } from "@/effects/HeroGradient";
import type { usePublicStatus } from "@/hooks/usePublicStatus";
import "@/styles/home.css";

interface HomePageProps {
  status: ReturnType<typeof usePublicStatus>;
  reducedMotion: boolean;
}

const APP_REPO = "https://github.com/iam-sebastien/mnmsw-api-spec";
const GITOPS_REPO = "https://github.com/iam-sebastien/mnmsw-k8s";

export function HomePage({ status, reducedMotion }: HomePageProps) {
  return (
    <>
      <LayerCarousel reducedMotion={reducedMotion} />

      <section className="home-signal shell" aria-labelledby="home-signal-title">
        <div>
          <h2 id="home-signal-title">Infrastructure is the portfolio.</h2>
          <p>
            Every page links to the files that make it true. The status here is fetched live, and it says so when the
            source cannot be reached rather than showing a green light it has not earned.
          </p>
        </div>
        <div className="home-signal__status" aria-label="Live platform status">
          <StatusPanel status={status.status} checkedAt={status.checked_at} stale={status.stale} />
          {status.loading && <p className="subtle-note" role="status">Checking the live status source…</p>}
        </div>
      </section>

      <PipelineWalk reducedMotion={reducedMotion} />

      <PromotionFlow />

      <section className="home-pillars shell" aria-labelledby="home-pillars-title">
        <h2 id="home-pillars-title">Four ways into the platform.</h2>
        <ul>
          {PLATFORM_PAGES.map((page) => (
            <li key={page.path}>
              <a href={page.path}>
                <span className="home-pillars__label">{page.navLabel}</span>
                <strong>{page.title}</strong>
                <span className="home-pillars__line">{PILLARS[page.path]}</span>
                <span className="home-pillars__go" aria-hidden="true">→</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="home-access" aria-labelledby="home-access-title">
        <div className="shell">
          <h2 id="home-access-title">Public and private, kept apart.</h2>
          <div className="home-access__columns">
            <div>
              <h3>On this site</h3>
              <ul>{ACCESS.public.map((line) => <li key={line}>{line}</li>)}</ul>
            </div>
            <div>
              <h3>In the operations view</h3>
              <ul>{ACCESS.private.map((line) => <li key={line}>{line}</li>)}</ul>
              <a className="text-link" href="/dashboard">Open private operations →</a>
              <p className="subtle-note">Needs the tailnet and a sign-in.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="home-journal shell" aria-labelledby="home-journal-title">
        <div className="home-journal__head">
          <h2 id="home-journal-title">From the engineering journal.</h2>
          <a className="text-link" href="/journal">All entries →</a>
        </div>
        <ol>
          {JOURNAL_ENTRIES.slice(0, 3).map((entry) => (
            <li key={entry.slug}>
              <a href={`/journal#${entry.slug}`}>
                <time dateTime={entry.date}>{formatEntryDate(entry.date)}</time>
                <strong>{entry.title}</strong>
                <span>{entry.summary}</span>
              </a>
            </li>
          ))}
        </ol>
      </section>

      <section className="home-cta" aria-labelledby="home-cta-title">
        <HeroGradient reducedMotion={reducedMotion} className="home-cta__gradient" />
        <div className="shell home-cta__inner">
          <h2 id="home-cta-title">Every claim here links to its source.</h2>
          <p>Two public repositories: the application with its pipeline, and the platform it runs on.</p>
          <div className="hero-actions">
            <a className="button button-primary" href={APP_REPO} rel="noreferrer">Application and pipeline <span aria-hidden="true">↗</span></a>
            <a className="button button-quiet" href={GITOPS_REPO} rel="noreferrer">Platform, as GitOps <span aria-hidden="true">↗</span></a>
            <a className="button button-quiet" href="/architecture">Architecture map <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </section>
    </>
  );
}
