import { usePublicStatus } from "./hooks/usePublicStatus";
import { useReducedMotion } from "./hooks/useMotion";
import { LiquidLogo } from "./components/LiquidLogo";
import { StatusPanel } from "./components/StatusPanel";
import { OperationsDashboard } from "./OperationsDashboard";

const NAVIGATION = [
  ["/projects", "Work"],
  ["/architecture", "Architecture"],
  ["/security", "Security"],
  ["/observability", "Observability"],
  ["/journal", "Journal"],
] as const;

const PAGE_COPY = {
  "/projects": {
    eyebrow: "FIELD NOTES / DELIVERY",
    title: "Systems built to be operated.",
    lede: "A working engineering portfolio: source, signed artifacts, GitOps delivery, and the live systems around them.",
    entries: [
      ["01", "Build once. Promote the digest.", "CI owns validation, scanning, SBOM production, and signing. A separate GitOps repository owns environment promotion."],
      ["02", "The platform is part of the product.", "Kubernetes, identity, policy, storage, and observability are treated as one operational system—not a diagram."],
      ["03", "Operations with evidence.", "The private dashboard reads real cluster and observability sources. Missing integrations remain unavailable rather than becoming sample data."],
    ],
  },
  "/architecture": {
    eyebrow: "FIELD NOTES / SYSTEMS",
    title: "A platform you can trace.",
    lede: "The architecture image is a source-controlled reference. Current node, application, and rollout state comes from the live read-only API.",
    entries: [
      ["01", "Edge and identity", "Tailscale provides private paths. Keycloak authenticates dashboard users; the API checks the read-only group before returning operations data."],
      ["02", "Delivery boundary", "The application repository produces the signed artifact. The platform repository promotes that immutable digest through environments."],
      ["03", "Runtime and recovery", "Kubernetes runs the workloads; Longhorn and the existing recovery systems hold state. Detailed resource inventory is private."],
    ],
  },
  "/security": {
    eyebrow: "FIELD NOTES / SECURITY",
    title: "Controls that travel with the artifact.",
    lede: "Security is a sequence of checks and enforced boundaries, with evidence attached to the build and deployment.",
    entries: [
      ["01", "Source and dependencies", "Gitleaks, dependency review, and static analysis run before an image is promoted."],
      ["02", "Image provenance", "The pipeline scans, records an SBOM, signs the immutable image digest, and keeps deployment ownership in GitOps."],
      ["03", "Runtime admission", "The platform verifies signatures and policy at admission. The dashboard API has read-only access and never reads Secrets."],
    ],
  },
  "/observability": {
    eyebrow: "FIELD NOTES / SIGNAL",
    title: "Observe what is actually running.",
    lede: "Prometheus, Grafana, Loki, and Tempo provide the existing signal path. Public pages expose only an aggregate status; detailed data stays private.",
    entries: [
      ["01", "Metrics", "Prometheus-backed measurements appear only when the query succeeds and the response is current."],
      ["02", "Logs and traces", "Loki and Tempo remain behind the platform's private access boundary; this site does not proxy their administration interfaces."],
      ["03", "Freshness", "Every live panel carries a check time. If a source is stale or unreachable, the UI says so."],
    ],
  },
  "/journal": {
    eyebrow: "FIELD NOTES / DECISIONS",
    title: "Engineering is a record of choices.",
    lede: "Short notes on the decisions that make a small homelab reproducible, observable, and safe to change.",
    entries: [
      ["01", "Why build-once matters", "Promotion moves the exact signed digest that passed the earlier gates; it does not rebuild a different image for each environment."],
      ["02", "Read-only means read-only", "A dashboard can explain operations without inheriting the ability to change them."],
      ["03", "Unknown is a valid state", "A missing data source should be visible as unavailable, not hidden behind a confident-looking placeholder."],
    ],
  },
  "/docs": {
    eyebrow: "FIELD NOTES / REFERENCES",
    title: "The decisions are part of the product.",
    lede: "Architecture and delivery references are versioned with the source. Live cluster state is linked to its source and check time.",
    entries: [
      ["01", "CI to CD boundary", "See how source validation, image signing, and GitOps promotion stay separate."],
      ["02", "Production release", "Release steps and approval boundaries are documented in the repository runbook."],
      ["03", "Live operations", "The private dashboard requires Tailscale, Keycloak, and the read-only operations role."],
    ],
  },
} as const;

function SiteHeader({ activePath, reducedMotion, privateView = false }: {
  activePath: string;
  reducedMotion: boolean;
  privateView?: boolean;
}) {
  return (
    <header className="site-header">
      <nav className="nav shell" aria-label="Primary navigation">
        <a className="brand-link" href="/" aria-label="Platform Engineering Lab home">
          <LiquidLogo active={!privateView && activePath === "/"} reducedMotion={reducedMotion} />
        </a>
        <div className="nav-links">
          {privateView ? (
            <a href="/">Public portfolio</a>
          ) : (
            <>
              {NAVIGATION.map(([href, label]) => (
                <a key={href} href={href} aria-current={activePath === href ? "page" : undefined}>{label}</a>
              ))}
              <a className="nav-private" href="/ops">Operations <span>Private</span></a>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}

function HomePage({ status }: { status: ReturnType<typeof usePublicStatus> }) {
  return (
    <>
      <section className="hero shell">
        <div className="hero-copy">
          <p className="eyebrow">PLATFORM ENGINEERING / LIVE SIGNAL</p>
          <h1>Build the platform.<br /><em>Show the signal.</em></h1>
          <p className="hero-lede">
            An engineering lab for Kubernetes, GitOps, secure delivery, and operations—grounded in what is running now.
          </p>
          <div className="hero-actions">
            <a className="button button-primary" href="/architecture">Explore the system <span>↗</span></a>
            <a className="button button-quiet" href="/ops">Open private operations <span>↗</span></a>
          </div>
        </div>
        <aside className="hero-signal" aria-label="Live platform status">
          <p className="eyebrow">A CURRENT READ, NOT A MOCKUP</p>
          <StatusPanel status={status.status} checkedAt={status.checked_at} stale={status.stale} />
          {status.loading && <p className="subtle-note" role="status">Checking the live status source…</p>}
        </aside>
        <div className="hero-index" aria-hidden="true"><span>PL / 01</span><span>Systems in motion</span></div>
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
            <a className="text-link" href="/assets/ci-to-cd-boundary.svg">View the CI to CD boundary ↗</a>
          </div>
          <ol className="delivery-list">
            <li><span>01</span><div><strong>Validate</strong><small>Tests, source scan, dependency scan</small></div></li>
            <li><span>02</span><div><strong>Package</strong><small>One immutable image digest</small></div></li>
            <li><span>03</span><div><strong>Prove</strong><small>SBOM, signature, and scan evidence</small></div></li>
            <li><span>04</span><div><strong>Promote</strong><small>Separate GitOps review and sync</small></div></li>
          </ol>
        </div>
      </section>

      <section className="section shell architecture-preview">
        <div className="section-heading">
          <p className="eyebrow">03 / THE PLATFORM</p>
          <h2>Designed to be inspected.</h2>
          <p className="section-lede">The diagram is versioned source. Current status stays live and is shown only at the approved level of detail.</p>
        </div>
        <figure className="architecture-figure">
          <img src="/assets/cluster-architecture.png" alt="Source-controlled reference diagram of the homelab platform architecture" loading="lazy" />
          <figcaption>Architecture reference · source-controlled · live workload state is shown in private operations.</figcaption>
        </figure>
      </section>
    </>
  );
}

function EditorialPage({ path, status }: { path: string; status: ReturnType<typeof usePublicStatus> }) {
  const page = PAGE_COPY[path as keyof typeof PAGE_COPY];
  if (!page) {
    return <main className="page shell"><p className="eyebrow">NOT FOUND</p><h1>This route is not part of the lab.</h1><a className="text-link" href="/">Return home ↗</a></main>;
  }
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
      <section className="editorial-list" aria-label={`${page.eyebrow} entries`}>
        {page.entries.map(([number, title, copy]) => (
          <article className="editorial-row" key={number}>
            <span className="entry-index">{number}</span>
            <h2>{title}</h2>
            <p>{copy}</p>
          </article>
        ))}
      </section>
      {path === "/architecture" && (
        <figure className="architecture-figure page-diagram">
          <img src="/assets/cluster-architecture.png" alt="Source-controlled platform architecture diagram" loading="lazy" />
          <figcaption>Current resource names and health are not exposed on this public page.</figcaption>
        </figure>
      )}
      {path === "/docs" && (
        <div className="reference-links">
          <a href="/assets/ci-to-cd-boundary.svg">CI to CD boundary <span>↗</span></a>
          <a href="/assets/cd-flow.svg">GitOps delivery flow <span>↗</span></a>
        </div>
      )}
    </main>
  );
}

export function App() {
  const path = window.location.pathname.replace(/\/$/, "") || "/";
  const privateView = path === "/ops";
  const status = usePublicStatus(!privateView);
  const reducedMotion = useReducedMotion();

  if (privateView) {
    return (
      <div className="site-frame">
        <SiteHeader activePath={path} reducedMotion={reducedMotion} privateView />
        <OperationsDashboard />
        <footer className="footer shell"><span>Platform Engineering Lab</span><span>Read-only operations view</span></footer>
      </div>
    );
  }

  return (
    <div className="site-frame">
      <SiteHeader activePath={path} reducedMotion={reducedMotion} />
      {path === "/" ? <HomePage status={status} /> : <EditorialPage path={path} status={status} />}
      <footer className="footer shell"><span>Platform Engineering Lab</span><span>Built, secured, and observed in a homelab.</span></footer>
    </div>
  );
}
