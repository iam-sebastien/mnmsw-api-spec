export type ArchitectureNodeId =
  | "source"
  | "actions"
  | "jenkins"
  | "artifact"
  | "gitops"
  | "argocd"
  | "runtime"
  | "web"
  | "identity"
  | "operations-api"
  | "kubernetes-api"
  | "observability";

export type ArchitectureLayer = "Delivery" | "Runtime" | "Access & data";

export interface ArchitectureEvidence {
  label: string;
  href: string;
}

export interface ArchitectureNode {
  id: ArchitectureNodeId;
  label: string;
  layer: ArchitectureLayer;
  position: [number, number, number];
  description: string;
  evidence: ArchitectureEvidence[];
}

export interface ArchitectureEdge {
  from: ArchitectureNodeId;
  to: ArchitectureNodeId;
}

const APP_REPOSITORY = "https://github.com/iam-sebastien/mnmsw-api-spec";
const GITOPS_REPOSITORY = "https://github.com/iam-sebastien/mnmsw-k8s";

export const ARCHITECTURE_NODES: ArchitectureNode[] = [
  {
    id: "source",
    label: "Source repository",
    layer: "Delivery",
    position: [-4.7, 1.25, 0.1],
    description: "The application repository holds the service, frontend, tests, and delivery contract. Changes are reviewed before they can become a release.",
    evidence: [{ label: "Open public source repository", href: APP_REPOSITORY }],
  },
  {
    id: "actions",
    label: "GitHub Actions validation",
    layer: "Delivery",
    position: [-2.85, 1.25, -0.2],
    description: "Pull-request and scheduled checks validate source, run Python and frontend tests, build the image, smoke-test it, and scan the result. PR validation does not deploy.",
    evidence: [{ label: "View GitHub Actions workflow", href: `${APP_REPOSITORY}/blob/main/.github/workflows/app-ci.yaml` }],
  },
  {
    id: "jenkins",
    label: "Jenkins release pipeline",
    layer: "Delivery",
    position: [-0.95, 1.25, 0.22],
    description: "The controlled release build runs source and image gates, tests, SAST, SBOM generation, signing, and attestation before handing off an immutable artifact.",
    evidence: [{ label: "View sanitized CI/CD boundary", href: "/assets/ci-to-cd-boundary.svg" }],
  },
  {
    id: "artifact",
    label: "Signed image + SBOM",
    layer: "Delivery",
    position: [0.95, 1.25, -0.18],
    description: "The artifact boundary carries one immutable image digest with its SBOM and verification evidence. Promotion does not rebuild a different image.",
    evidence: [{ label: "View artifact handoff diagram", href: "/assets/ci-to-cd-boundary.svg" }],
  },
  {
    id: "gitops",
    label: "GitOps repository",
    layer: "Delivery",
    position: [2.85, 1.25, 0.18],
    description: "A separate platform repository owns environment manifests and promotion. A reviewed change updates the desired digest; CI does not apply cluster changes.",
    evidence: [{ label: "Open public GitOps repository", href: GITOPS_REPOSITORY }],
  },
  {
    id: "argocd",
    label: "Argo CD reconciliation",
    layer: "Delivery",
    position: [4.7, 1.25, -0.08],
    description: "Argo CD reconciles the approved GitOps state. Promotion and rollback are expressed through reviewed repository changes.",
    evidence: [{ label: "View GitOps delivery flow", href: "/assets/cd-flow.svg" }],
  },
  {
    id: "runtime",
    label: "Kubernetes runtime",
    layer: "Runtime",
    position: [-4.7, -1.25, -0.15],
    description: "The cluster runs on Proxmox virtual machines: three control-plane and four worker nodes. Kubernetes services include Traefik ingress, Longhorn storage, Kyverno admission policy, and platform observability. This map intentionally omits node identities and addresses.",
    evidence: [{ label: "View GitOps delivery flow", href: "/assets/cd-flow.svg" }],
  },
  {
    id: "web",
    label: "Public web service",
    layer: "Runtime",
    position: [-2.85, -1.25, 0.2],
    description: "React/Vite is built into the existing Python WSGI image. The public process has no Kubernetes token and exposes only aggregate status and freshness.",
    evidence: [{ label: "View public source", href: APP_REPOSITORY }],
  },
  {
    id: "identity",
    label: "Tailscale + Keycloak access",
    layer: "Access & data",
    position: [-0.95, -1.25, -0.22],
    description: "The detailed operations route is private to the tailnet and requires Keycloak Authorization Code + PKCE plus the approved read-only group.",
    evidence: [{ label: "View access and API contract", href: `${APP_REPOSITORY}/blob/main/README.md` }],
  },
  {
    id: "operations-api",
    label: "Read-only operations API",
    layer: "Access & data",
    position: [0.95, -1.25, 0.16],
    description: "A separate WSGI service authorizes private requests and collects a short-lived snapshot. Its GitOps activation remains gated on a signed image and owner-managed identity setup.",
    evidence: [{ label: "View API implementation", href: `${APP_REPOSITORY}/blob/main/app/dashboard_api.py` }],
  },
  {
    id: "kubernetes-api",
    label: "Kubernetes Node API",
    layer: "Access & data",
    position: [2.85, -1.25, -0.16],
    description: "The API service account is limited to read-only Node objects; the collector returns only node name, readiness, and kubelet version. It does not read Pod, Deployment, or Secret objects.",
    evidence: [{ label: "View read-only collector", href: `${APP_REPOSITORY}/blob/main/app/live_sources.py` }],
  },
  {
    id: "observability",
    label: "Prometheus observability",
    layer: "Access & data",
    position: [4.7, -1.25, 0.12],
    description: "Prometheus supplies Argo, workload, pod-state, and resource signals to the private API. Grafana, Loki, and Tempo remain behind their own access boundaries; public pages receive only an aggregate status.",
    evidence: [{ label: "View live-data collector", href: `${APP_REPOSITORY}/blob/main/app/live_sources.py` }],
  },
];

export const ARCHITECTURE_EDGES: ArchitectureEdge[] = [
  { from: "source", to: "actions" },
  { from: "source", to: "jenkins" },
  { from: "jenkins", to: "artifact" },
  { from: "artifact", to: "gitops" },
  { from: "gitops", to: "argocd" },
  { from: "argocd", to: "runtime" },
  { from: "runtime", to: "web" },
  { from: "runtime", to: "operations-api" },
  { from: "web", to: "operations-api" },
  { from: "identity", to: "operations-api" },
  { from: "operations-api", to: "kubernetes-api" },
  { from: "operations-api", to: "observability" },
];

export const ARCHITECTURE_LAYER_COLORS: Record<ArchitectureLayer, string> = {
  Delivery: "#cbb58d",
  Runtime: "#86aaa6",
  "Access & data": "#92a8bd",
};
