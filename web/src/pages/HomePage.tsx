import { ArchitectureExplorer } from "@/components/ArchitectureExplorer";
import { StatusPanel } from "@/components/StatusPanel";
import { HeroGradient } from "@/effects/HeroGradient";
import type { usePublicStatus } from "@/hooks/usePublicStatus";

interface HomePageProps {
  status: ReturnType<typeof usePublicStatus>;
  reducedMotion: boolean;
}

export function HomePage({ status, reducedMotion }: HomePageProps) {
  return (
    <>
      <section className="hero shell">
        <HeroGradient reducedMotion={reducedMotion} />
        <div className="hero-copy">
          <p className="eyebrow">PLATFORM ENGINEERING / LIVE SIGNAL</p>
          <h1>Build the platform.<br /><em>Show the signal.</em></h1>
          <p className="hero-lede">
            An engineering lab for Kubernetes, GitOps, secure delivery, and operations—grounded in what is running now.
          </p>
          <div className="hero-actions">
            <a className="button button-primary" href="/architecture">Explore the system <span>↗</span></a>
            <a className="button button-quiet" href="/dashboard">Open private operations <span>↗</span></a>
          </div>
        </div>
        <aside className="hero-signal" aria-label="Live platform status">
          <p className="eyebrow">A CURRENT READ, NOT A MOCKUP</p>
          <StatusPanel status={status.status} checkedAt={status.checked_at} stale={status.stale} />
          {status.loading && <p className="subtle-note" role="status">Checking the live status source…</p>}
        </aside>
        <div className="hero-index" aria-hidden="true"><span>PL / 01</span><span>Systems in motion</span></div>
      </section>

      <section className="section shell architecture-public-section">
        <ArchitectureExplorer />
      </section>

      <section className="section shell intro-section">
        <div className="section-heading">
          <p className="eyebrow">01 / THE LAB</p>
          <h2>Infrastructure is the portfolio.</h2>
        </div>
        <p className="section-lede">
          Every component has an operational story: how it is built, who can see it, where it runs, and what happens when a source goes quiet.
        </p>
      </section>

      <section className="section section-rule shell">
        <div className="editorial-grid">
          <article><span className="entry-index">01</span><h3>Delivery with provenance</h3><p>Build once, scan the artifact, sign its digest, and promote through a separate GitOps boundary.</p></article>
          <article><span className="entry-index">02</span><h3>Operations without write access</h3><p>The public app stays tokenless. A separate API reads only the resources required for the private dashboard.</p></article>
          <article><span className="entry-index">03</span><h3>Evidence over assertion</h3><p>Current status comes from Kubernetes, Argo CD, and Prometheus—not a hard-coded green badge.</p></article>
        </div>
      </section>

      <section className="section section-dark">
        <div className="shell split-section">
          <div>
            <p className="eyebrow">02 / DELIVERY MODEL</p>
            <h2>Build once.<br /><em>Promote the digest.</em></h2>
            <p className="section-lede">CI produces the signed artifact contract. The platform repository owns deployment and promotion.</p>
            <a className="text-link" href="/ci-cd">How delivery works ↗</a>
            {" "}
            <a className="text-link ml-6" href="/assets/ci-to-cd-boundary.svg">View the CI to CD boundary ↗</a>
          </div>
          <ol className="delivery-list">
            <li><span>01</span><div><strong>Validate</strong><small>Tests, source scan, dependency scan</small></div></li>
            <li><span>02</span><div><strong>Package</strong><small>One immutable image digest</small></div></li>
            <li><span>03</span><div><strong>Prove</strong><small>SBOM, signature, and scan evidence</small></div></li>
            <li><span>04</span><div><strong>Promote</strong><small>Separate GitOps review and sync</small></div></li>
          </ol>
        </div>
      </section>
    </>
  );
}
