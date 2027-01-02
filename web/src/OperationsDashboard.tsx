import Keycloak from "keycloak-js";
import { useEffect, useMemo, useState } from "react";
import { parseOperationsOverview, type OperationsOverview, type SourceHealth } from "./api/ops";
import { fetchOidcConfig, isOperationsHost } from "./auth/config";
import { ClusterTopology } from "./components/ClusterTopology";
import { GlassSurface } from "./components/GlassSurface";
import { isStatusStale } from "./api/status";
import { useReducedMotion, webglAvailable } from "./hooks/useMotion";

type ViewState = "loading" | "unconfigured" | "unauthorized" | "forbidden" | "unavailable" | "ready";

function stateSummary(sources: OperationsOverview["sources"]): SourceHealth {
  const required = [sources.kubernetes, sources.argocd];
  if (required.includes("unavailable")) return "unavailable";
  if (required.includes("degraded")) return "degraded";
  return "healthy";
}

function metric(value: number | undefined, unit: "cores" | "bytes"): string {
  if (value === undefined || !Number.isFinite(value)) return "Unavailable";
  if (unit === "cores") return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value)} cores`;
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  let amount = value;
  let index = 0;
  while (amount >= 1024 && index < units.length - 1) {
    amount /= 1024;
    index += 1;
  }
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(amount)} ${units[index]}`;
}

function sourceLabel(source: SourceHealth): string {
  return source === "healthy" ? "Connected" : source === "degraded" ? "Degraded" : "Unavailable";
}

export function OperationsDashboard() {
  const [state, setState] = useState<ViewState>("loading");
  const [overview, setOverview] = useState<OperationsOverview | null>(null);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const reducedMotion = useReducedMotion();
  const privateHost = useMemo(() => isOperationsHost(window.location.hostname), []);

  useEffect(() => {
    if (!privateHost) {
      setState("unavailable");
      return;
    }

    let active = true;
    let client: Keycloak | null = null;
    let interval = 0;

    const loadOverview = async () => {
      if (!client?.token) return;
      try {
        await client.updateToken(30);
        const response = await fetch("/api/ops/overview", {
          headers: { Accept: "application/json", Authorization: `Bearer ${client.token}` },
          cache: "no-store",
        });
        if (!active) return;
        if (response.status === 401) return setState("unauthorized");
        if (response.status === 403) return setState("forbidden");
        if (!response.ok) return setState("unavailable");
        const value = parseOperationsOverview(await response.json());
        if (!value) return setState("unavailable");
        setOverview(value);
        setState("ready");
        setSelectedNode((current) => value.nodes.some((node) => node.name === current)
          ? current
          : value.nodes[0]?.name ?? null);
      } catch {
        if (active) setState("unavailable");
      }
    };

    const initialize = async () => {
      const config = await fetchOidcConfig();
      if (!active) return;
      if (!config) {
        setState("unconfigured");
        return;
      }
      try {
        const issuer = new URL(config.issuer);
        const realm = issuer.pathname.split("/")[2];
        client = new Keycloak({ url: issuer.origin, realm, clientId: config.clientId });
        const authenticated = await client.init({
          onLoad: "login-required",
          pkceMethod: "S256",
          checkLoginIframe: false,
          responseMode: "query",
        });
        if (!active) return;
        if (!authenticated || !client.token) {
          setState("unauthorized");
          return;
        }
        await loadOverview();
        interval = window.setInterval(() => { void loadOverview(); }, 30_000);
      } catch {
        if (active) setState("unavailable");
      }
    };

    void initialize();
    return () => {
      active = false;
      if (interval) window.clearInterval(interval);
    };
  }, [privateHost]);

  if (!privateHost) {
    return (
      <main className="private-gate shell">
        <p className="eyebrow">PRIVATE OPERATIONS</p>
        <h1>Inside the platform.</h1>
        <p>
          This dashboard is available only on the Tailscale-only operations host. Open the reviewer view from your
          invited Tailnet address and sign in with Keycloak; no private operations data is shown on the public site.
        </p>
        <a className="text-link" href="/environment">How reviewer access works <span aria-hidden="true">→</span></a>
        <a className="text-link" href="/">Return to the public portfolio ↗</a>
      </main>
    );
  }

  if (state !== "ready" || !overview) {
    const message = {
      loading: "Checking Keycloak and live data…",
      unconfigured: "Keycloak client configuration is not available.",
      unauthorized: "Sign-in is required to view operations data.",
      forbidden: "Your Keycloak account does not have platform read-only access.",
      unavailable: "Identity or live cluster data is unavailable. No sample values are shown.",
      ready: "",
    }[state];
    return (
      <main className="private-gate shell" aria-live="polite">
        <p className="eyebrow">PRIVATE OPERATIONS</p>
        <h1>Inside the platform.</h1>
        <p>{message}</p>
        <a className="text-link" href="/">Return to the public portfolio ↗</a>
      </main>
    );
  }

  const platformStatus = stateSummary(overview.sources);
  const stale = isStatusStale(overview.checked_at);

  return (
    <main className="operations-shell">
      <section className="ops-hero shell">
        <div className="ops-hero-copy">
          <p className="eyebrow">PRIVATE OPERATIONS / READ ONLY</p>
          <h1>Inside the platform.</h1>
          <p>Live workload, GitOps, and resource state. Every panel is sourced from the cluster or marked unavailable.</p>
          <GlassSurface className="ops-health glass-surface">
            <span className={`status-indicator status-indicator--${platformStatus}`} aria-hidden="true" />
            <strong>{platformStatus === "healthy" ? "Platform healthy" : platformStatus === "degraded" ? "Platform degraded" : "Platform unavailable"}</strong>
            {stale && <span className="status-panel__stale">Stale data</span>}
            <time dateTime={overview.checked_at ?? undefined}>{overview.checked_at ? `Checked ${new Date(overview.checked_at).toLocaleString()}` : "No current check time"}</time>
          </GlassSurface>
        </div>

        <div className="ops-hero-scene">
          <p className="eyebrow">01 / LIVE TOPOLOGY</p>
          <h2>Resources in orbit.</h2>
          <p className="scene-instructions">Select a node, or use arrow keys, trackpad, or swipe to move through returned cluster data.</p>
          <ClusterTopology
            nodes={overview.nodes}
            selected={selectedNode}
            onSelect={setSelectedNode}
            webglAvailable={webglAvailable()}
            reducedMotion={reducedMotion}
          />
        </div>
      </section>

      <section className="shell ops-service-links" aria-labelledby="ops-service-links-title">
        <div className="section-heading">
          <p className="eyebrow">PRIVATE / VERIFIED VIEWER ACCESS</p>
          <h2 id="ops-service-links-title">Continue into a service.</h2>
          <p className="section-lede">
            Application links appear only when this Keycloak account has that service's viewer-only role. The Homepage card opens the existing operator directory; each linked application enforces its own role.
          </p>
        </div>
        {overview.reviewer_links.length > 0 ? (
          <div className="ops-service-link-grid">
            {overview.reviewer_links.map((link) => (
              <a key={link.id} href={link.href} target="_blank" rel="noopener noreferrer">
                <span>Open {link.label}</span>
                <small>{link.id === "homepage" ? "Platform directory · opens in a new tab" : "Viewer access · opens in a new tab"}</small>
                <span aria-hidden="true">↗</span>
              </a>
            ))}
          </div>
        ) : (
          <p className="ops-service-links__empty" role="status">
            No application viewer roles are assigned to this account. The live operations overview remains available here.
          </p>
        )}
      </section>

      <section className="shell ops-sources-section">
        <div className="section-heading">
          <p className="eyebrow">02 / SOURCE HEALTH</p>
          <h2>Connected systems.</h2>
        </div>
        <div className="source-ledger">
          {Object.entries(overview.sources).map(([name, value]) => (
            <div className="source-row" key={name}>
              <span>{name}</span>
              <strong className={`source-state source-state--${value}`}>{sourceLabel(value)}</strong>
            </div>
          ))}
          <div className="source-row">
            <span>Jenkins</span>
            <strong className="source-state source-state--unavailable">
              {overview.integrations.jenkins === "healthy" ? "Connected" : "Unavailable"}
            </strong>
          </div>
        </div>
      </section>

      <section className="shell ops-metrics-section">
        <div className="section-heading">
          <p className="eyebrow">03 / OBSERVABILITY</p>
          <h2>Measured, not imagined.</h2>
        </div>
        <div className="metric-ledger">
          <GlassSurface className="metric-surface"><span>CPU</span><strong>{overview.sources.prometheus === "healthy" ? metric(overview.metrics.cpu_cores, "cores") : "Unavailable"}</strong></GlassSurface>
          <GlassSurface className="metric-surface"><span>Memory</span><strong>{overview.sources.prometheus === "healthy" ? metric(overview.metrics.memory_bytes, "bytes") : "Unavailable"}</strong></GlassSurface>
        </div>
      </section>

      <section className="shell ops-workloads-section">
        <div className="section-heading">
          <p className="eyebrow">04 / GITOPS & ROLLOUTS</p>
          <h2>What is running.</h2>
        </div>
        {overview.applications.length ? (
          <div className="app-ledger">
            {overview.applications.map((application) => (
              <div className="app-row" key={`${application.namespace}:${application.name}`}>
                <span><strong>{application.name}</strong><small>{application.namespace ?? "Namespace unavailable"}</small></span>
                <span>{application.sync ?? "Sync unavailable"}</span>
                <span>{application.health ?? "Health unavailable"}</span>
              </div>
            ))}
          </div>
        ) : <p className="empty-state">No live Argo CD application data is available.</p>}
        {overview.workloads.length > 0 && (
          <div className="app-ledger app-ledger--rollouts">
            {overview.workloads.map((workload) => (
              <div className="app-row" key={`${workload.namespace}:${workload.name}`}>
                <span><strong>{workload.name}</strong><small>{workload.namespace}</small></span>
                <span>{workload.ready}/{workload.desired} ready</span>
                <span>{workload.available}/{workload.desired} available</span>
              </div>
            ))}
          </div>
        )}
        {overview.pods.length > 0 && (
          <div className="app-ledger app-ledger--pods">
            {overview.pods.map((pod) => (
              <div className="app-row" key={`${pod.namespace}:${pod.name}`}>
                <span><strong>{pod.name}</strong><small>{pod.namespace}</small></span>
                <span>{pod.phase ?? "Phase unavailable"}</span>
                <span>{pod.restarts} restarts</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
