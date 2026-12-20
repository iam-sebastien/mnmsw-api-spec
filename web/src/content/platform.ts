/**
 * Copy for the Kubernetes, CI/CD & GitOps, DevSecOps and Observability pages.
 *
 * Every statement here was checked on 2026-12-20 against the public repositories (the evidence links) and, read-only,
 * against the running cluster's Argo CD applications and Kyverno policies. Rules for editing it:
 * - Claim only what a linked file shows or what you have checked on the cluster, and say what is partial.
 * - No internal hostnames, addresses, node names or live resource details: those stay on the private dashboard.
 * - Update VERIFIED_ON when you re-check.
 */

export const VERIFIED_ON = "2026-12-20";

export const APP = "https://github.com/iam-sebastien/mnmsw-api-spec/blob/main";
export const APP_TREE = "https://github.com/iam-sebastien/mnmsw-api-spec/tree/main";
export const GITOPS = "https://github.com/iam-sebastien/mnmsw-k8s/tree/main";
export const GITOPS_FILE = "https://github.com/iam-sebastien/mnmsw-k8s/blob/main";

export interface Evidence {
  label: string;
  href: string;
}

export interface Fact {
  label: string;
  value: string;
}

export interface ContentSection {
  title: string;
  body: string;
  /** Says plainly that this part is limited or unfinished. */
  scope?: string;
  evidence: Evidence[];
  /** A page of this site that shows the section in practice. */
  follow?: Evidence;
}

export interface PlatformPage {
  path: "/kubernetes" | "/ci-cd" | "/devsecops" | "/observability";
  navLabel: string;
  eyebrow: string;
  title: string;
  lede: string;
  facts: Fact[];
  sections: ContentSection[];
}

export const PLATFORM_PAGES: PlatformPage[] = [
  {
    path: "/kubernetes",
    navLabel: "Kubernetes",
    eyebrow: "FIELD NOTES / KUBERNETES",
    title: "A cluster built from parts you can name.",
    lede: "kubeadm on Proxmox virtual machines, managed through Argo CD. Every component below is declared in the public GitOps repository.",
    facts: [
      { label: "Control-plane nodes", value: "3" },
      { label: "Worker nodes", value: "4" },
      { label: "Kubernetes", value: "v1.34" },
    ],
    sections: [
      {
        title: "Bootstrap once, then GitOps",
        body: "The nodes are Proxmox virtual machines joined with kubeadm. After bootstrap, one root Argo CD Application points at the rest of the repository, so every platform change after that is a pull request.",
        evidence: [{ label: "clusters/homelab", href: `${GITOPS}/clusters/homelab` }],
        follow: { label: "Every Argo CD application, with its live state", href: "/kubernetes/inventory" },
      },
      {
        title: "Traffic stays on the lab network",
        body: "MetalLB hands out load-balancer addresses on the lab network and Traefik is the ingress controller. Remote access goes through the Tailscale operator and a subnet router, so administration interfaces are reachable on the tailnet, not the internet.",
        evidence: [
          { label: "platform/metallb", href: `${GITOPS}/platform/metallb` },
          { label: "platform/traefik", href: `${GITOPS}/platform/traefik` },
          { label: "platform/tailscale", href: `${GITOPS}/platform/tailscale` },
        ],
      },
      {
        title: "A private certificate authority",
        body: "cert-manager issues certificates from the lab's own CA, and trust-manager distributes that CA bundle to the workloads that need to trust it.",
        evidence: [
          { label: "cert-manager issuers", href: `${GITOPS_FILE}/platform/cert-manager-config/issuers.yaml` },
          { label: "platform/trust-manager", href: `${GITOPS}/platform/trust-manager` },
        ],
      },
      {
        title: "Block, object and database storage",
        body: "Longhorn provides replicated block volumes, with CSI snapshots through the snapshot controller. SeaweedFS provides S3-compatible object storage inside the cluster. CloudNativePG is installed as the PostgreSQL operator.",
        evidence: [
          { label: "platform/longhorn", href: `${GITOPS}/platform/longhorn` },
          { label: "platform/seaweedfs", href: `${GITOPS}/platform/seaweedfs` },
          { label: "platform/cnpg-operator", href: `${GITOPS}/platform/cnpg-operator` },
        ],
      },
      {
        title: "Backups, with their limit written down",
        body: "Longhorn backs up the data volumes to a SeaweedFS bucket every night. Velero is set up to back up Kubernetes objects to another bucket. Its first backup and restore, of objects only, worked on 2026-12-20; its two schedules are still paused, so it does not run on its own yet.",
        scope: "Both buckets are on the same physical host as the cluster. This protects against mistakes, not against losing the host.",
        evidence: [{ label: "Velero values and notes", href: `${GITOPS_FILE}/platform/velero/values.yaml` }],
        follow: { label: "Velero's first backup and restore, compared object by object", href: "/kubernetes/restore-drill" },
      },
      {
        title: "Identity and secrets",
        body: "Keycloak, run by its operator, is the single sign-on provider; Argo CD signs users in through it. Secrets that live in Git are Sealed Secrets, encrypted for the cluster. HashiCorp Vault also runs in the cluster.",
        evidence: [
          { label: "platform/identity", href: `${GITOPS}/platform/identity` },
          { label: "platform/sealed-secrets", href: `${GITOPS}/platform/sealed-secrets` },
          { label: "platform/vault", href: `${GITOPS}/platform/vault` },
        ],
      },
      {
        title: "Service mesh",
        body: "Linkerd is installed, and a demo namespace is meshed to show mutual TLS between pods, including a pod without a proxy that cannot present a mesh identity.",
        scope: "The application namespaces are not meshed yet.",
        evidence: [
          { label: "platform/linkerd", href: `${GITOPS}/platform/linkerd` },
          { label: "Meshed demo namespace", href: `${GITOPS_FILE}/platform/namespaces/ns-mesh-demo.yaml` },
        ],
      },
    ],
  },
  {
    path: "/ci-cd",
    navLabel: "CI/CD & GitOps",
    eyebrow: "FIELD NOTES / DELIVERY",
    title: "Build once. Promote the digest.",
    lede: "CI produces one scanned, signed image per commit. A separate GitOps repository decides where that exact digest runs.",
    facts: [
      { label: "CI runs per commit", value: "1" },
      { label: "Environments", value: "dev · staging · prod" },
      { label: "Merged by a person", value: "staging, prod" },
    ],
    sections: [
      {
        title: "Pull requests are checked, never deployed",
        body: "GitHub Actions runs the Python and frontend tests on every pull request, builds the container image, smoke-tests it and scans it with Trivy. Third-party actions are pinned to a commit.",
        evidence: [{ label: "app-ci workflow", href: `${APP}/.github/workflows/app-ci.yaml` }],
      },
      {
        title: "One Jenkins run per commit",
        body: "Jenkins runs in the cluster with short-lived agent pods. One run does the source checks, the tests and SonarQube, builds the image with Kaniko and pushes it to Nexus, scans it, produces its SBOM, and signs it. The image tag carries the version, the commit and the build number.",
        evidence: [
          { label: "Jenkinsfile", href: `${APP}/Jenkinsfile` },
          { label: "Job definitions", href: `${APP}/jenkins/jobs.groovy` },
        ],
        follow: { label: "Follow one real run, from merge to staging", href: "/ci-cd/run" },
      },
      {
        title: "Promotion is a pull request",
        body: "The delivery job opens a pull request in the GitOps repository that changes the image digest of one environment. The dev pull request merges itself once its checks pass; staging needs a person to merge it. Closing a promotion pull request rejects that release.",
        evidence: [
          { label: "Jenkinsfile.deliver", href: `${APP}/Jenkinsfile.deliver` },
          { label: "promote-dev workflow", href: `${GITOPS_FILE}/.github/workflows/promote-dev.yaml` },
        ],
      },
      {
        title: "Production needs QA evidence",
        body: "Production is a promotion of its own. A QA sign-off job records a signed attestation for the exact digest, then the release job promotes it. The cluster refuses production pods whose image lacks that attestation.",
        evidence: [
          { label: "Jenkinsfile.signoff", href: `${APP}/Jenkinsfile.signoff` },
          { label: "Jenkinsfile.release", href: `${APP}/Jenkinsfile.release` },
        ],
      },
      {
        title: "Argo CD applies it; rollback is a revert",
        body: "Argo CD reconciles each environment from its overlay. CI never applies the application's manifests. Rolling back means a pull request that restores the last known-good digest, reviewed like any promotion.",
        evidence: [
          { label: "Environment overlays", href: `${GITOPS}/apps/mnmsw-api-spec/overlays` },
          { label: "Release and rollback runbook", href: `${APP}/docs/runbooks/production-release.md` },
        ],
      },
    ],
  },
  {
    path: "/devsecops",
    navLabel: "DevSecOps",
    eyebrow: "FIELD NOTES / SECURITY",
    title: "Controls that travel with the artifact.",
    lede: "Each gate leaves evidence: a report, an SBOM, a signature or an attestation. The cluster checks the signature and the attestation again at admission.",
    facts: [
      { label: "Image signing", value: "Cosign" },
      { label: "SBOM", value: "CycloneDX" },
      { label: "Admission", value: "Kyverno" },
    ],
    sections: [
      {
        title: "Secrets stay out of the history",
        body: "Gitleaks scans the whole git history in every Jenkins run and in the pull-request checks, and fails on any finding.",
        evidence: [{ label: "Gitleaks configuration", href: `${APP}/.gitleaks.toml` }],
      },
      {
        title: "Dependencies, configuration and the image",
        body: "Trivy checks dependencies, Dockerfile misconfiguration and licences before the build, and the pushed image after it. A finding with no fixed version can only be accepted with a written reason and an expiry date, so it comes back for review.",
        evidence: [{ label: "Accepted findings, with expiry", href: `${APP}/.trivyignore.yaml` }],
      },
      {
        title: "Static analysis that sees the coverage",
        body: "SonarQube runs after the tests, so its quality gate includes the coverage report they just wrote.",
        evidence: [{ label: "Jenkinsfile", href: `${APP}/Jenkinsfile` }],
      },
      {
        title: "Signed, with the SBOM attested",
        body: "Cosign signs the image digest and attests its CycloneDX SBOM, and the pipeline verifies both before it hands the image on.",
        evidence: [{ label: "Jenkinsfile", href: `${APP}/Jenkinsfile` }],
      },
      {
        title: "Admission control",
        body: "Kyverno image policies deny the application's pods unless the image is signed by the pipeline's key; production also needs the signed QA attestation for that digest. Baseline policies flag latest tags, privileged pods, hostPath volumes, host namespaces, missing resource limits and root users.",
        scope: "The baseline policies warn and audit; only the signature and attestation policies deny.",
        evidence: [
          { label: "Image verification policies", href: `${GITOPS_FILE}/platform/kyverno/extras/policies.yaml` },
          { label: "Baseline policies", href: `${GITOPS}/platform/admission-policies` },
        ],
        follow: { label: "See what the cluster answered to four requests", href: "/devsecops/admission" },
      },
      {
        title: "Dynamic scanning in staging",
        body: "After the staging promotion, OWASP ZAP imports the OpenAPI description and runs its passive API scan against every documented route. It sends no attacks, so it is safe on a shared environment.",
        evidence: [
          { label: "Jenkinsfile.deliver", href: `${APP}/Jenkinsfile.deliver` },
          { label: "openapi.yaml", href: `${APP}/openapi.yaml` },
        ],
      },
      {
        title: "This site's own runtime",
        body: "The container runs as a numeric non-root user with a read-only root filesystem and every Linux capability dropped. The public web pod mounts no Kubernetes token. Every response carries a strict Content-Security-Policy and the usual hardening headers.",
        evidence: [
          { label: "Deployment", href: `${GITOPS_FILE}/apps/mnmsw-api-spec/base/deployment.yaml` },
          { label: "Dockerfile", href: `${APP}/Dockerfile` },
          { label: "Security headers", href: `${APP}/app/main.py` },
        ],
      },
      {
        title: "A pinned supply chain",
        body: "Base images are pinned by digest and GitHub Actions by commit. Dependabot proposes updates as pull requests, which go through the same checks.",
        evidence: [{ label: "Dependabot configuration", href: `${APP}/.github/dependabot.yml` }],
      },
    ],
  },
  {
    path: "/observability",
    navLabel: "Observability",
    eyebrow: "FIELD NOTES / SIGNAL",
    title: "Observe what is actually running.",
    lede: "Metrics, logs and traces each have one path into the cluster's own stack. Publicly this site shows only an aggregate status; the detail stays private.",
    facts: [
      { label: "Metrics", value: "Prometheus" },
      { label: "Logs", value: "Loki" },
      { label: "Traces", value: "Tempo" },
    ],
    sections: [
      {
        title: "Metrics and alerts",
        body: "kube-prometheus-stack runs Prometheus, Alertmanager and Grafana, with the stack's default alert rules and scrape targets for the platform components.",
        evidence: [{ label: "kube-prometheus-stack values", href: `${GITOPS_FILE}/platform/kube-prometheus-stack/values.yaml` }],
      },
      {
        title: "Logs that survive a sick control plane",
        body: "Grafana Alloy runs on every node, control planes included, and ships container log files to Loki. It reads the files on the node rather than going through the API server, so logs keep flowing when the API server is the problem.",
        evidence: [{ label: "Alloy values and notes", href: `${GITOPS_FILE}/platform/alloy/values.yaml` }],
      },
      {
        title: "One address for telemetry",
        body: "An OpenTelemetry Collector gateway receives OTLP and forwards traces to Tempo, logs to Loki, and metrics to a scrape endpoint for Prometheus. Applications know one address; changing a backend is a change in one place.",
        evidence: [{ label: "Collector values and notes", href: `${GITOPS_FILE}/platform/opentelemetry/values.yaml` }],
      },
      {
        title: "Bounded metrics in this app",
        body: "The app counts requests by route and status code. Unknown paths all count as one route, so a scanner probing random URLs cannot create an unbounded number of series.",
        scope: "No Prometheus scrape target for this app is declared yet.",
        evidence: [{ label: "app/main.py", href: `${APP}/app/main.py` }],
      },
      {
        title: "Freshness over confidence",
        body: "The public status is healthy, degraded or unavailable, with the time it was checked. When the source cannot be reached or the answer is out of date, the page says so instead of showing sample data.",
        evidence: [{ label: "Status allowlist", href: `${APP}/app/main.py` }, { label: "Read-only collector", href: `${APP_TREE}/app` }],
      },
    ],
  },
];

export function platformPage(path: string): PlatformPage | undefined {
  return PLATFORM_PAGES.find((page) => page.path === path);
}
