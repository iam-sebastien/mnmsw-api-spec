/**
 * Copy for the Decisions page: why the platform is built the way it is, and where it stops.
 *
 * The decisions are condensed from the GitOps repository's decision log (docs/interview-decisions.md) and brought up to
 * date with what was checked on 2026-12-20 (see platform.ts). The same rules apply as there: claim only what a linked
 * file shows, say what is partial, and publish no internal hostnames, addresses or node names.
 */
import { GITOPS, GITOPS_FILE, type Evidence } from "./platform";

const DECISIONS_DOC = `${GITOPS_FILE}/docs/interview-decisions.md`;

export interface Decision {
  id: string;
  title: string;
  chose: string;
  insteadOf: string;
  why: string;
  cost: string;
  /** What would change on a team with a budget or a real domain, where the docs say so. */
  elsewhere?: string;
  evidence: Evidence[];
}

export const DECISIONS: Decision[] = [
  {
    id: "public-repository",
    title: "A public GitOps repository",
    chose: "The repository that describes the cluster is public, and Argo CD reads it without any credential. The history was squashed before the first push, so an old local commit holding an already-expired key was never uploaded.",
    insteadOf: "A private repository with a read-only deploy key in Argo CD, which is what a company would usually do.",
    why: "No credential in the cluster just to read Git, and a platform anyone can inspect. No plain Secret is ever committed: a validation script fails on rendered Secrets and on key and token patterns, Gitleaks scans the full history, and main is protected.",
    cost: "Everything committed is world-readable, including how the lab is addressed and built. That is a map, not a key.",
    evidence: [{ label: "Decision log, D1", href: `${DECISIONS_DOC}#d1-public-repo-scrubbed-history` }],
  },
  {
    id: "sealed-secrets",
    title: "Sealed Secrets for secrets in Git",
    chose: "Values are encrypted against the cluster's public certificate, so only this cluster can decrypt them, and each one opens only under its exact name and namespace.",
    insteadOf: "SOPS with age (Argo CD would need a plugin), External Secrets Operator (it needs a separate secret store), or secrets created by hand (the cluster would no longer be rebuildable from Git).",
    why: "One cluster, a public repository, and the fewest moving parts.",
    cost: "The sealing key is the crown jewel: lose it and every sealed value is unrecoverable, so it needs an off-cluster backup after each renewal. Sealing does not rotate the values themselves.",
    evidence: [{ label: "Decision log, D2", href: `${DECISIONS_DOC}#d2-sealed-secrets` }],
  },
  {
    id: "private-ca",
    title: "A private certificate authority, not a public domain",
    chose: "cert-manager runs the lab's own certificate authority, and service names live in a private DNS zone under the reserved .internal suffix.",
    insteadOf: "A public domain with Let's Encrypt, or the names the tailnet provides.",
    why: "When someone signs in to Argo CD, the Argo CD pod itself calls Keycloak at the same HTTPS address the browser used. That name has to resolve and be trusted from a laptop and from inside a pod, and tailnet names resolve to addresses pods cannot reach.",
    cost: "Every device has to trust the root certificate once.",
    elsewhere: "With a real domain, the one issuer points at Let's Encrypt and the private DNS server goes. Ingresses name the issuer in a single annotation, so nothing else changes.",
    evidence: [{ label: "Decision log, D3", href: `${DECISIONS_DOC}#d3-private-ca-and-labinternal-not-a-real-domain` }],
  },
  {
    id: "object-storage",
    title: "Object storage inside the cluster, with its limit stated",
    chose: "SeaweedFS provides S3-compatible buckets inside the cluster, and each consumer gets a key limited to its own bucket. The backups use it.",
    insteadOf: "MinIO, or Garage, whose layout and keys are set with imperative commands that do not fit GitOps.",
    why: "Buckets, identities and replication are declarative, with a maintained Apache-2.0 chart. Pointing a consumer at storage outside the cluster later is one endpoint value and a key.",
    cost: "It lives inside the failure domain it protects. It survives a deleted volume or a bad upgrade, not the loss of the host, so the backups are a copy, not disaster recovery.",
    evidence: [{ label: "Decision log, D4", href: `${DECISIONS_DOC}#d4-in-cluster-s3-seaweedfs-and-why-it-is-not-real-dr` }],
  },
  {
    id: "traefik",
    title: "Traefik as the ingress controller",
    chose: "Traefik is the single front door for the lab's web interfaces.",
    insteadOf: "Staying on ingress-nginx, which the Kubernetes project has retired, or going straight to the Gateway API.",
    why: "Keycloak's operator, Argo CD and Grafana all create Ingress objects, so Ingress support had to come first. Traefik is maintained and can also serve the Gateway API once that is switched on.",
    cost: "Its CRDs ship inside the Helm chart, so Argo CD applies it with server-side apply, and its annotations differ from ingress-nginx's.",
    evidence: [
      { label: "Decision log, D5", href: `${DECISIONS_DOC}#d5-traefik-replacing-ingress-nginx` },
      { label: "Traefik values", href: `${GITOPS}/platform/traefik` },
    ],
  },
  {
    id: "remove-the-key",
    title: "Remove a credential rather than guard it",
    chose: "Remote access to the lab network goes through an operator-managed Tailscale Connector. It holds no auth key: the operator mints a short-lived one for each pod.",
    insteadOf: "The original hand-applied router, which kept a reusable auth key in a plain environment variable that a read-only group could read, or moving that key into a Secret that would need rotating.",
    why: "A secret that does not exist cannot leak. kubectl itself travels this route, so the new router went up beside the old one and was proven alone before the old one was deleted. The old key was revoked last, so nothing could re-authenticate with it.",
    cost: "Approving the route is a console step outside Git, and one replica is a single point of failure for remote kubectl.",
    evidence: [{ label: "Decision log, D6", href: `${DECISIONS_DOC}#d6-a-connector-for-the-subnet-router-not-a-deployment-with-a-key` }],
  },
  {
    id: "admission",
    title: "Native admission policies first, Kyverno only where needed",
    chose: "Baseline rules (no latest tags, no privileged pods, resource limits, non-root) are native ValidatingAdmissionPolicies that warn and audit. Kyverno, installed small, does only what native policies cannot: verify image signatures and the QA attestation, and deny without them.",
    insteadOf: "Kyverno for every rule, or no admission control at all.",
    why: "Native policies run inside the API server, with nothing to install or to go down. This control plane is disk-bound, so every extra webhook call has a cost.",
    cost: "Kyverno is set to fail open: if it is down, images are not checked rather than every deployment being blocked. That trades enforcement for availability, on purpose.",
    evidence: [
      { label: "Policy design", href: `${GITOPS_FILE}/docs/policy.md` },
      { label: "Kyverno policies", href: `${GITOPS_FILE}/platform/kyverno/extras/policies.yaml` },
    ],
  },
  {
    id: "break-glass",
    title: "Keep a tested break-glass login",
    chose: "Argo CD keeps its local admin account, on an access path that depends on none of DNS, the certificate authority, Traefik, Keycloak or PostgreSQL. The local login was proven before single sign-on was relied on.",
    insteadOf: "Disabling the local account as soon as single sign-on worked.",
    why: "The risk it adds, a standing credential, is smaller than being locked out of the tool that fixes single sign-on.",
    cost: "A local password with no multi-factor authentication sits beside single sign-on. One setting turns it off if the trade changes.",
    evidence: [{ label: "Decision log, D8", href: `${DECISIONS_DOC}#d8-break-glass-local-admin` }],
  },
];

export interface SmallDecision {
  decision: string;
  reason: string;
}

export const SMALL_DECISIONS: SmallDecision[] = [
  { decision: "One Argo CD Application per component, app-of-apps", reason: "What is enabled is readable in one folder." },
  { decision: "No automatic pruning on platform Applications", reason: "Deleting a namespace or a volume cannot be undone. The cost: removing a file from Git does not remove the object, so deletions are deliberate." },
  { decision: "One PostgreSQL instance for Keycloak (it was three, replicating synchronously)", reason: "Cut to free memory and disk IO. The cost: no standby, so sign-in is down until the database restarts." },
  { decision: "Park the observability stack instead of forcing it", reason: "It kept the work in Git and made the stop visible. Metrics and alerts came back lean, one stage at a time." },
  { decision: "Render and schema-check every pinned chart in CI", reason: "helm template silently ignores unknown values keys, so a typo would otherwise pass review." },
  { decision: "API access by tailnet group, never by person", reason: "Joining and leaving are group edits. The cost: the tailnet policy lives outside this repository." },
];

export interface Limit {
  title: string;
  body: string;
}

/** What the lab is not, as of the last check. Each line is in the docs; none is a promise. */
export const NOT_THIS: Limit[] = [
  { title: "Not hardware-resilient", body: "One Proxmox host and one HDD pool. The three control planes and four workers are separate virtual machines, not separate failure domains." },
  { title: "Not disaster-recoverable", body: "Backups go to object storage on the same host. One restore drill brought a volume back into a scratch volume and its files matched; another restored the dev environment's objects beside the original. The application was not started on either copy, and no rebuild drill has been run." },
  { title: "Not on a supported Kubernetes version", body: "Kubernetes 1.34 reached end of life on 2026-10-27. The upgrade plan is written and its blockers are known; it has not been run." },
  { title: "Not network-segmented", body: "The CNI, Flannel, does not enforce NetworkPolicy. Linkerd's mutual TLS covers a demo namespace only." },
  { title: "Not highly available", body: "Keycloak, its database, Traefik and cert-manager run one replica each to save memory, so draining a node is a short outage for whatever runs on it." },
  { title: "Not entirely in Git", body: "Argo CD's own install, the etcd tuning, one DNS stanza, the tailnet policy and the sealing-key backup were done by hand. They are written down, but none can be rebuilt from Git alone." },
];

export const NEXT_STEPS: Limit[] = [
  { title: "Faster disks for the control plane", body: "SSD or NVMe, ideally on separate machines. It removes the root cause behind the flapping control plane and the backup stall." },
  { title: "Backups that leave the host", body: "Off-site object storage, etcd snapshots copied off the nodes and database WAL archiving, then a restore drill that starts the application and a rebuild drill on a scratch cluster." },
  { title: "The Kubernetes upgrade", body: "1.35, then 1.36, one node at a time behind the disk-pressure gate, with the blockers the plan found removed first." },
  { title: "Segmentation and enforcement", body: "An enforcing CNI with default-deny NetworkPolicies, then the baseline admission rules moved from audit to enforce." },
  { title: "Fewer exceptions", body: "A real domain with Let's Encrypt, kubelet serving certificates so metrics-server can verify TLS, and Argo CD managing its own install last." },
];

export const RECORD_SOURCES: Evidence[] = [
  { label: "Decision log and incident stories", href: DECISIONS_DOC },
  { label: "Where things stand", href: `${GITOPS_FILE}/docs/interview-guide.md#0-where-things-stand-read-this-first` },
  { label: "Kubernetes upgrade plan", href: `${GITOPS_FILE}/docs/k8s-upgrade.md` },
  { label: "Resilience plan and restore drill", href: `${GITOPS_FILE}/docs/phase-4-resilience.md` },
];
