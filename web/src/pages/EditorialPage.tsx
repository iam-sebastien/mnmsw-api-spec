import { ArchitectureExplorer } from "@/components/ArchitectureExplorer";
import { StatusPanel } from "@/components/StatusPanel";
import { ArchitectureTour } from "@/components/tour/ArchitectureTour";
import type { usePublicStatus } from "@/hooks/usePublicStatus";

/** Pages that are a short editorial list: the architecture explorer page and the two secondary pages. */
export const PAGE_COPY = {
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
    lede: "Explore the source-verified delivery and runtime boundaries. This map explains the system; it is not a live resource inventory.",
    entries: [
      ["01", "Edge and identity", "Tailscale provides private paths. Keycloak authenticates dashboard users; the API checks the read-only group before returning operations data."],
      ["02", "Delivery boundary", "The application repository produces the signed artifact. The platform repository promotes that immutable digest through environments."],
      ["03", "Runtime and recovery", "Kubernetes runs the workloads; Longhorn and the existing recovery systems hold state. Detailed resource inventory is private."],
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

export function NotFoundPage() {
  return (
    <main className="page shell">
      <p className="eyebrow">NOT FOUND</p>
      <h1>This route is not part of the lab.</h1>
      <a className="text-link" href="/">Return home ↗</a>
    </main>
  );
}

export function EditorialPage({ path, status }: { path: string; status: ReturnType<typeof usePublicStatus> }) {
  const page = PAGE_COPY[path as keyof typeof PAGE_COPY];
  if (!page) return <NotFoundPage />;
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
      {path === "/architecture" && <ArchitectureTour />}
      {path === "/architecture" && <ArchitectureExplorer />}
      <section className="editorial-list" aria-label={`${page.eyebrow} entries`}>
        {page.entries.map(([number, title, copy]) => (
          <article className="editorial-row" key={number}>
            <span className="entry-index">{number}</span>
            <h2>{title}</h2>
            <p>{copy}</p>
          </article>
        ))}
      </section>
      {path === "/docs" && (
        <div className="reference-links">
          <a href="/assets/ci-to-cd-boundary.svg">CI to CD boundary <span>↗</span></a>
          <a href="/assets/cd-flow.svg">GitOps delivery flow <span>↗</span></a>
        </div>
      )}
    </main>
  );
}
