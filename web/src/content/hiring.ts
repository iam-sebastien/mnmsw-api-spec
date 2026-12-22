/**
 * Copy for the About page, written for recruiters and hiring managers: what the lab shows and where each skill can
 * be checked. Same rules as platform.ts.
 */
import { APP, APP_TREE, GITOPS, GITOPS_FILE, type Evidence } from "./platform";

/** The thirty-second version. */
export const SUMMARY: string[] = [
  "A seven-node Kubernetes cluster (three control planes, four workers) on Proxmox virtual machines, built with kubeadm and managed by Argo CD from a public Git repository. Changes are pull requests, not kubectl.",
  "Every commit to the application gets one Jenkins run: secret, dependency and static analysis, tests, an image build, an SBOM and a signature. Promotion is a pull request, and production also needs a signed QA attestation that the cluster checks before it runs the image.",
  "Single sign-on, secrets in Git, a private certificate authority, metrics, logs and traces, backups with a restore drill, and a service mesh demo, each with its limits written down.",
  "When something broke, the cause was measured and written up: slow disks under etcd, a sync that pruned Argo CD's own defaults, a backup that stalled the control plane.",
];

export interface Skill {
  skill: string;
  shown: string;
  /** A page of this site that explains it; absent where the files are the only place to check. */
  page?: Evidence;
  /** The files that prove it. */
  source: Evidence;
}

export const SKILLS: Skill[] = [
  {
    skill: "Kubernetes administration",
    shown: "A kubeadm cluster run day to day, and an upgrade planned from what the live nodes actually showed.",
    page: { label: "Kubernetes", href: "/kubernetes" },
    source: { label: "Upgrade plan", href: `${GITOPS_FILE}/docs/k8s-upgrade.md` },
  },
  {
    skill: "GitOps with Argo CD",
    shown: "One root Application, an Application per component, projects as trust boundaries, single sign-on with roles from groups.",
    page: { label: "CI/CD & GitOps", href: "/ci-cd" },
    source: { label: "clusters/homelab", href: `${GITOPS}/clusters/homelab` },
  },
  {
    skill: "CI/CD pipelines",
    shown: "Jenkins with short-lived agent pods for builds, GitHub Actions for pull-request checks, and promotion by pull request.",
    page: { label: "One real run", href: "/ci-cd/run" },
    source: { label: "Jenkinsfile", href: `${APP}/Jenkinsfile` },
  },
  {
    skill: "Supply-chain security",
    shown: "Gitleaks, Trivy, SonarQube, OWASP ZAP, a CycloneDX SBOM, Cosign signatures, and Kyverno refusing unsigned images.",
    page: { label: "DevSecOps", href: "/devsecops" },
    source: { label: "Kyverno policies", href: `${GITOPS_FILE}/platform/kyverno/extras/policies.yaml` },
  },
  {
    skill: "Identity and secrets",
    shown: "Keycloak single sign-on with roles taken from groups, Sealed Secrets in a public repository, HashiCorp Vault.",
    page: { label: "Kubernetes", href: "/kubernetes" },
    source: { label: "platform/identity", href: `${GITOPS}/platform/identity` },
  },
  {
    skill: "Networking and TLS",
    shown: "MetalLB, Traefik, a private certificate authority with cert-manager, and remote access through Tailscale with no stored key.",
    page: { label: "Kubernetes", href: "/kubernetes" },
    source: { label: "platform/traefik", href: `${GITOPS}/platform/traefik` },
  },
  {
    skill: "Storage and backups",
    shown: "Longhorn volumes, SeaweedFS object storage, CloudNativePG, Velero, and two restore drills whose limits are stated.",
    page: { label: "Kubernetes", href: "/kubernetes" },
    source: { label: "Resilience plan", href: `${GITOPS_FILE}/docs/phase-4-resilience.md` },
  },
  {
    skill: "Observability",
    shown: "Prometheus, Alertmanager and Grafana; Loki fed by Alloy; an OpenTelemetry Collector in front of Tempo.",
    page: { label: "Observability", href: "/observability" },
    source: { label: "kube-prometheus-stack", href: `${GITOPS}/platform/kube-prometheus-stack` },
  },
  {
    skill: "Incident analysis",
    shown: "Problems measured, fixed and written up, with what was learned and what changed.",
    source: { label: "What went wrong", href: `${GITOPS_FILE}/docs/interview-decisions.md#4-what-went-wrong-and-what-i-learned` },
  },
  {
    skill: "Application code",
    shown: "This site: a Python service with tests, and a React and TypeScript frontend with unit tests and a coverage gate.",
    page: { label: "One real run", href: "/ci-cd/run" },
    source: { label: "Application source", href: `${APP_TREE}/web` },
  },
];
