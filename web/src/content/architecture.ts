/**
 * The cluster map on /architecture: what runs, in which layer, and what talks to what.
 *
 * Every box and every line below was read from a file in the public repositories on CHECKED_ON (the evidence links
 * name the file). Rules for editing it, the same as platform.ts:
 * - Draw a line only where a manifest, a pipeline file or the repository's own docs show it.
 * - No hostnames, addresses, node names or live resource details: those stay on the private dashboard.
 * - `apps` are Argo CD application names; the page matches them against the public status feed for its health dots.
 */
import { APP, APP_TREE, GITOPS, GITOPS_FILE, type Evidence } from "./platform";

export const CHECKED_ON = "2026-12-21";

export type LaneId = "outside" | "delivery" | "access" | "trust" | "workloads" | "signals" | "data";

export interface Lane {
  id: LaneId;
  title: string;
}

export const LANES: Lane[] = [
  { id: "outside", title: "Outside the cluster" },
  { id: "delivery", title: "Build and deliver" },
  { id: "access", title: "Ways in" },
  { id: "trust", title: "Trust, identity, policy" },
  { id: "workloads", title: "What runs" },
  { id: "signals", title: "Signals" },
  { id: "data", title: "State and recovery" },
];

export interface ArchNode {
  id: string;
  label: string;
  lane: LaneId;
  /** One plain sentence. */
  what: string;
  /** Says plainly where this part stops. */
  scope?: string;
  /** Argo CD applications behind this box, for its health dot. */
  apps?: string[];
  evidence: Evidence[];
  /** A page of this site that shows it in practice. */
  follow?: Evidence;
}

export interface ArchEdge {
  id: string;
  from: string;
  to: string;
  label: string;
}

export interface ArchFlow {
  id: string;
  label: string;
  blurb: string;
  edges: string[];
}

const platform = (dir: string): Evidence => ({ label: `platform/${dir}`, href: `${GITOPS}/platform/${dir}` });

export const NODES: ArchNode[] = [
  {
    id: "app-repo", label: "Application repository", lane: "outside",
    what: "This site's code, its tests and the Jenkins pipeline that builds it.",
    evidence: [{ label: "Jenkinsfile", href: `${APP}/Jenkinsfile` }, { label: "mnmsw-api-spec", href: APP_TREE }],
    follow: { label: "One real run, with its timestamps", href: "/ci-cd/run" },
  },
  {
    id: "gitops-repo", label: "GitOps repository", lane: "outside",
    what: "Every platform component and environment, written as files. A change is a pull request.",
    evidence: [{ label: "clusters/homelab", href: `${GITOPS}/clusters/homelab` }],
    follow: { label: "Every Argo CD application, with its live state", href: "/kubernetes/inventory" },
  },
  {
    id: "tailnet", label: "Invited devices", lane: "outside",
    what: "Reviewers join the lab's Tailscale network by invitation to reach the private interfaces.",
    scope: "Invitations are not self-service.",
    evidence: [platform("tailscale")],
    follow: { label: "How a reviewer gets in", href: "/environment" },
  },

  {
    id: "jenkins", label: "Jenkins", lane: "delivery", apps: ["jenkins"],
    what: "One run per commit: secret, dependency and static checks, tests, an image build, a scan, an SBOM and a signature.",
    evidence: [platform("jenkins"), { label: "Jenkinsfile", href: `${APP}/Jenkinsfile` }],
    follow: { label: "One real run", href: "/ci-cd/run" },
  },
  {
    id: "sonarqube", label: "SonarQube", lane: "delivery", apps: ["sonarqube"],
    what: "Static analysis of the code. The Jenkins run fails if the quality gate does.",
    evidence: [platform("sonarqube")],
  },
  {
    id: "nexus", label: "Nexus registry", lane: "delivery", apps: ["nexus"],
    what: "The private registry that holds the signed images the nodes pull.",
    evidence: [platform("nexus")],
  },
  {
    id: "argocd", label: "Argo CD", lane: "delivery", apps: ["argocd-config"],
    what: "Compares the GitOps repository with the cluster and makes the cluster match. Users sign in through Keycloak.",
    evidence: [platform("argocd-config")],
    follow: { label: "Every application, with its live state", href: "/kubernetes/inventory" },
  },

  {
    id: "tailscale", label: "Tailscale subnet router", lane: "access", apps: ["tailscale-subnet-router", "tailscale-config"],
    what: "Lets invited devices reach the lab network. The Tailscale operator runs it and no key is stored.",
    evidence: [platform("tailscale-subnet-router")],
  },
  {
    id: "metallb", label: "MetalLB", lane: "access", apps: ["metallb-config"],
    what: "Gives services addresses on the lab network.",
    evidence: [platform("metallb")],
  },
  {
    id: "traefik", label: "Traefik", lane: "access", apps: ["traefik"],
    what: "The ingress controller. Every web interface in the cluster is routed through it, over TLS.",
    evidence: [platform("traefik")],
  },
  {
    id: "lab-dns", label: "Lab DNS", lane: "access", apps: ["lab-dns"],
    what: "A small CoreDNS that answers for the lab's private names and points them at Traefik.",
    evidence: [platform("lab-dns")],
  },

  {
    id: "keycloak", label: "Keycloak", lane: "trust", apps: ["identity", "keycloak-operator", "identity-realm"],
    what: "Single sign-on. Argo CD, Jenkins, Grafana and SonarQube sign users in through it.",
    evidence: [platform("identity"), platform("identity-realm")],
  },
  {
    id: "cert-manager", label: "cert-manager and private CA", lane: "trust", apps: ["cert-manager", "cert-manager-config"],
    what: "Issues each web interface's certificate from the lab's own certificate authority.",
    evidence: [{ label: "cert-manager issuers", href: `${GITOPS_FILE}/platform/cert-manager-config/issuers.yaml` }],
  },
  {
    id: "trust-manager", label: "trust-manager", lane: "trust", apps: ["trust-manager"],
    what: "Hands the lab's CA bundle to the workloads that must trust those certificates.",
    evidence: [platform("trust-manager")],
  },
  {
    id: "sealed-secrets", label: "Sealed Secrets", lane: "trust", apps: ["sealed-secrets"],
    what: "Secrets are encrypted for the cluster before they go into Git.",
    evidence: [platform("sealed-secrets")],
  },
  {
    id: "vault", label: "Vault", lane: "trust", apps: ["vault"],
    what: "A secrets store that runs in its own namespace.",
    scope: "No workload reads from it yet.",
    evidence: [platform("vault")],
  },
  {
    id: "kyverno", label: "Kyverno", lane: "trust", apps: ["kyverno", "admission-policies"],
    what: "Admission policy. It refuses application images that lack a valid Cosign signature.",
    evidence: [{ label: "Kyverno policies", href: `${GITOPS_FILE}/platform/kyverno/extras/policies.yaml` }],
    follow: { label: "What the cluster refused", href: "/devsecops/admission" },
  },

  {
    id: "site", label: "This site", lane: "workloads", apps: ["mnmsw-api-spec-dev", "mnmsw-api-spec-staging", "mnmsw-api-spec-prod"],
    what: "Runs in dev, staging and production, each from the same signed image digest.",
    evidence: [{ label: "apps/mnmsw-api-spec", href: `${GITOPS}/apps/mnmsw-api-spec` }],
    follow: { label: "Merge to staging, step by step", href: "/ci-cd/run" },
  },
  {
    id: "homepage", label: "Homepage", lane: "workloads", apps: ["homepage"],
    what: "The operators' directory of the lab's services.",
    evidence: [{ label: "apps/homepage", href: `${GITOPS}/apps/homepage` }],
  },
  {
    id: "mesh-demo", label: "Linkerd demo", lane: "workloads", apps: ["linkerd", "linkerd-demo"],
    what: "Linkerd is installed, and one demo namespace is meshed to show mutual TLS between pods.",
    scope: "The application namespaces are not meshed yet.",
    evidence: [platform("linkerd")],
  },

  {
    id: "prometheus", label: "Prometheus and Alertmanager", lane: "signals", apps: ["kube-prometheus-stack"],
    what: "Scrapes metrics from the cluster and the platform, and evaluates the alerts.",
    evidence: [platform("kube-prometheus-stack")],
    follow: { label: "What is watched", href: "/observability" },
  },
  {
    id: "grafana", label: "Grafana", lane: "signals", apps: ["kube-prometheus-stack"],
    what: "Dashboards over metrics, logs and traces. Users sign in through Keycloak.",
    evidence: [platform("kube-prometheus-stack")],
  },
  {
    id: "loki", label: "Loki", lane: "signals", apps: ["loki"],
    what: "Stores the logs.",
    evidence: [platform("loki")],
  },
  {
    id: "alloy", label: "Alloy", lane: "signals", apps: ["alloy"],
    what: "Reads every node's pod log files and ships them to Loki.",
    evidence: [platform("alloy")],
  },
  {
    id: "tempo", label: "Tempo", lane: "signals", apps: ["tempo"],
    what: "Stores the traces.",
    evidence: [platform("tempo")],
  },
  {
    id: "otel", label: "OpenTelemetry Collector", lane: "signals", apps: ["opentelemetry"],
    what: "One address for applications to send traces and logs. It forwards them to Tempo and Loki.",
    evidence: [platform("opentelemetry")],
  },

  {
    id: "longhorn", label: "Longhorn", lane: "data", apps: ["longhorn", "snapshot-controller", "storage-classes"],
    what: "Replicated block volumes, with a nightly backup to SeaweedFS.",
    evidence: [platform("longhorn")],
  },
  {
    id: "seaweedfs", label: "SeaweedFS", lane: "data", apps: ["seaweedfs"],
    what: "S3-compatible object storage inside the cluster. Both backup buckets are here.",
    scope: "It sits on the same physical host as the cluster, so it protects against mistakes, not against losing the host.",
    evidence: [platform("seaweedfs")],
  },
  {
    id: "cnpg", label: "CloudNativePG", lane: "data", apps: ["cnpg-operator"],
    what: "Runs PostgreSQL for Keycloak and SonarQube.",
    evidence: [platform("cnpg-operator"), { label: "Keycloak's database", href: `${GITOPS_FILE}/platform/identity/keycloak-db.yaml` }],
  },
  {
    id: "velero", label: "Velero", lane: "data", apps: ["velero", "velero-ui"],
    what: "Backs up Kubernetes objects to a SeaweedFS bucket. Its first backup and restore worked.",
    evidence: [{ label: "Velero values and notes", href: `${GITOPS_FILE}/platform/velero/values.yaml` }],
    follow: { label: "The restore, compared object by object", href: "/kubernetes/restore-drill" },
  },
];

export const EDGES: ArchEdge[] = [
  { id: "commit", from: "app-repo", to: "jenkins", label: "every commit" },
  { id: "analyse", from: "jenkins", to: "sonarqube", label: "static analysis" },
  { id: "push", from: "jenkins", to: "nexus", label: "signed image" },
  { id: "promote", from: "jenkins", to: "gitops-repo", label: "promotion pull request" },
  { id: "desired", from: "gitops-repo", to: "argocd", label: "desired state" },
  { id: "admit", from: "argocd", to: "kyverno", label: "changes pass admission" },
  { id: "allow", from: "kyverno", to: "site", label: "admits or refuses" },
  { id: "pull", from: "nexus", to: "site", label: "image pulled by the nodes" },
  { id: "seal", from: "gitops-repo", to: "sealed-secrets", label: "secrets stay encrypted" },

  { id: "invite", from: "tailnet", to: "tailscale", label: "invited devices" },
  { id: "route", from: "tailscale", to: "traefik", label: "reaches the lab network" },
  { id: "address", from: "metallb", to: "traefik", label: "gives it an address" },
  { id: "names", from: "lab-dns", to: "traefik", label: "private names point here" },
  { id: "to-keycloak", from: "traefik", to: "keycloak", label: "sign-in page" },
  { id: "to-argocd", from: "traefik", to: "argocd", label: "web interface" },
  { id: "to-jenkins", from: "traefik", to: "jenkins", label: "web interface" },
  { id: "to-grafana", from: "traefik", to: "grafana", label: "web interface" },
  { id: "to-nexus", from: "traefik", to: "nexus", label: "registry and web interface" },
  { id: "to-homepage", from: "traefik", to: "homepage", label: "web interface" },
  { id: "to-site", from: "traefik", to: "site", label: "this site" },

  { id: "sso-argocd", from: "keycloak", to: "argocd", label: "sign-in" },
  { id: "sso-jenkins", from: "keycloak", to: "jenkins", label: "sign-in" },
  { id: "sso-grafana", from: "keycloak", to: "grafana", label: "sign-in" },
  { id: "sso-sonarqube", from: "keycloak", to: "sonarqube", label: "sign-in" },
  { id: "kc-db", from: "keycloak", to: "cnpg", label: "its database" },
  { id: "sq-db", from: "sonarqube", to: "cnpg", label: "its database" },
  { id: "certs", from: "cert-manager", to: "traefik", label: "private-CA certificates" },
  { id: "ca", from: "trust-manager", to: "grafana", label: "CA bundle" },

  { id: "logs", from: "alloy", to: "loki", label: "pod logs" },
  { id: "traces", from: "otel", to: "tempo", label: "traces" },
  { id: "otel-logs", from: "otel", to: "loki", label: "logs" },
  { id: "proxy-traces", from: "traefik", to: "tempo", label: "its own traces" },
  { id: "g-metrics", from: "prometheus", to: "grafana", label: "metrics" },
  { id: "g-logs", from: "loki", to: "grafana", label: "logs" },
  { id: "g-traces", from: "tempo", to: "grafana", label: "traces" },

  { id: "lh-backup", from: "longhorn", to: "seaweedfs", label: "nightly backups" },
  { id: "velero-objects", from: "velero", to: "seaweedfs", label: "object backups" },
];

export const FLOWS: ArchFlow[] = [
  {
    id: "delivery", label: "A commit's path",
    blurb: "From a commit to the running site: checked, built, signed, promoted by pull request, and admitted.",
    edges: ["commit", "analyse", "push", "promote", "desired", "admit", "allow", "pull"],
  },
  {
    id: "access", label: "How a reviewer gets in",
    blurb: "Over the invited tailnet, through the ingress, then a Keycloak sign-in at each service.",
    edges: ["invite", "route", "to-keycloak", "sso-argocd", "sso-jenkins", "sso-grafana"],
  },
  {
    id: "signals", label: "Where signals go",
    blurb: "Logs, traces and metrics end up in Grafana.",
    edges: ["logs", "traces", "otel-logs", "proxy-traces", "g-metrics", "g-logs", "g-traces"],
  },
  {
    id: "recovery", label: "Where backups go",
    blurb: "Volumes and Kubernetes objects are both copied to object storage.",
    edges: ["lh-backup", "velero-objects"],
  },
];

/** The foundation under every box: drawn, not clickable. */
export const FOUNDATION = { host: "One Proxmox host", controlPlanes: 3, workers: 4 };

/**
 * The four services a reviewer can open once invited, as the private reviewer view lists them. The addresses are the ones the
 * public repositories already document (README, ingress manifests). They resolve only over the lab's tailnet, and each
 * service asks for its own Keycloak sign-in. No other private address belongs on a public page.
 */
export const SERVICE_CARDS = [
  { id: "argocd", name: "Argo CD", tag: "Applications", href: "https://argocd.lab.internal/", sees: "Every application, with its sync and health." },
  { id: "jenkins", name: "Jenkins", tag: "Pipelines", href: "https://jenkins.lab.internal/", sees: "The jobs and pipeline builds." },
  { id: "grafana", name: "Grafana", tag: "Dashboards", href: "https://grafana.lab.internal/", sees: "Dashboards for metrics, logs and traces." },
  { id: "homepage", name: "Homepage", tag: "Directory", href: "https://homepage.lab.internal/", sees: "The directory of the lab's services." },
] as const;

export const nodeById = (id: string): ArchNode => {
  const node = NODES.find((item) => item.id === id);
  if (!node) throw new Error(`unknown architecture node: ${id}`);
  return node;
};
