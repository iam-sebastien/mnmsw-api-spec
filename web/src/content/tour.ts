/**
 * The guided architecture tour on /architecture. Same rule as platform.ts: every statement here is already published
 * elsewhere on the site, from the public repositories or a read-only check, and nothing names a host, address or node.
 * The scene that goes with each step is drawn in components/tour/TourScene.tsx.
 */
import type { Evidence, Fact } from "./platform";

const GITOPS = "https://github.com/iam-sebastien/mnmsw-k8s/tree/main";
const GITOPS_FILE = "https://github.com/iam-sebastien/mnmsw-k8s/blob/main";
const APP = "https://github.com/iam-sebastien/mnmsw-api-spec/blob/main";
const APP_TREE = "https://github.com/iam-sebastien/mnmsw-api-spec/tree/main";

export type TourStepId =
  | "machine" | "cluster" | "request" | "change" | "promotion" | "guard-rails" | "access" | "signals" | "backups" | "whole";

export interface TourStep {
  id: TourStepId;
  /** Short name for the step rail and the Next button. */
  name: string;
  title: string;
  body: string[];
  /** What this step adds to the picture, in the order it appears. */
  changes: string[];
  /** Heading for the changes list, when the step adds nothing new. */
  changesTitle?: string;
  facts: Fact[];
  /** What the picture shows at this step, for people who cannot see it. */
  alt: string;
  evidence: Evidence[];
  follow: { label: string; href: string };
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: "machine",
    name: "The machine",
    title: "One machine, seven virtual machines.",
    body: [
      "Everything in the lab runs on one physical Proxmox host. It is split into seven virtual machines, and those virtual machines become the Kubernetes nodes.",
      "One host is also the failure boundary: if it goes down, every node goes down with it.",
    ],
    changes: ["One Proxmox host", "Seven virtual machines on it"],
    facts: [
      { label: "Physical host", value: "1" },
      { label: "Virtual machines", value: "7" },
    ],
    alt: "One physical host, drawn as a flat machine, with seven virtual machines standing on it in two rows.",
    evidence: [{ label: "clusters/homelab", href: `${GITOPS}/clusters/homelab` }],
    follow: { label: "Inside the cluster", href: "/kubernetes" },
  },
  {
    id: "cluster",
    name: "The cluster",
    title: "Three run the cluster, four run the work.",
    body: [
      "kubeadm joined the seven virtual machines into one Kubernetes cluster. Three control-plane nodes run the Kubernetes API and decide where workloads go. Four workers run those workloads as pods.",
      "Longhorn provides replicated block volumes for the pods that keep data. After this bootstrap, Argo CD manages the rest of the platform from Git, so every change is a pull request.",
    ],
    changes: ["Three control-plane nodes", "Four workers running pods", "Longhorn volumes under the workers"],
    facts: [
      { label: "Control plane", value: "3 nodes" },
      { label: "Workers", value: "4 nodes" },
      { label: "Kubernetes", value: "v1.34" },
    ],
    alt: "The back row of three virtual machines is marked as the control plane, the front row of four as workers with pods on top, and a storage layer sits under the workers. A dashed line around them marks the cluster.",
    evidence: [
      { label: "clusters/homelab", href: `${GITOPS}/clusters/homelab` },
      { label: "platform/longhorn", href: `${GITOPS}/platform/longhorn` },
    ],
    follow: { label: "Every Argo CD application, with its live state", href: "/kubernetes/inventory" },
  },
  {
    id: "request",
    name: "A request",
    title: "A request comes in.",
    body: [
      "A browser on the lab network asks for the web app. MetalLB answers on a load-balancer address, and Traefik, the ingress controller, passes the request to the web pod over TLS, with a certificate from the lab's own certificate authority.",
      "The web pod runs as a non-root user, on a read-only filesystem, with no Kubernetes token. Administration takes a different path: through Tailscale, on the tailnet, not from the internet.",
    ],
    changes: ["MetalLB address", "Traefik ingress, with the lab's own certificates", "The web pod", "Administration on the tailnet"],
    facts: [
      { label: "Load balancer", value: "MetalLB" },
      { label: "Ingress", value: "Traefik" },
      { label: "Remote access", value: "Tailscale" },
    ],
    alt: "A browser beside the host sends a request through a MetalLB address and the Traefik gate to the web pod on a worker. An administrator's laptop reaches the control plane over a separate dashed tailnet path.",
    evidence: [
      { label: "platform/traefik", href: `${GITOPS}/platform/traefik` },
      { label: "Web app Deployment", href: `${GITOPS_FILE}/apps/mnmsw-api-spec/base/deployment.yaml` },
    ],
    follow: { label: "How traffic flows", href: "/kubernetes" },
  },
  {
    id: "change",
    name: "A change",
    title: "A change, built once.",
    body: [
      "A pull request runs GitHub Actions: the Python and frontend tests, an image build, a smoke test and a Trivy scan. Pull requests are checked, never deployed.",
      "After the merge, one Jenkins run in the cluster does the source checks, the tests and SonarQube, builds the image with Kaniko, pushes it to Nexus, scans it, writes its SBOM and signs it with Cosign. One run makes one image.",
    ],
    changes: ["GitHub: the source repository and its checks", "A platform layer: what runs on the cluster", "Jenkins and its short-lived agent pods", "Nexus, the image registry"],
    facts: [
      { label: "Pull requests", value: "GitHub Actions" },
      { label: "Builds", value: "Jenkins" },
      { label: "Registry", value: "Nexus" },
    ],
    alt: "GitHub appears at the top left. Above the cluster, a raised platform shows the services that run on it. A change travels from the source repository through the pull-request checks to Jenkins on that platform, and the signed image goes to Nexus beside it.",
    evidence: [
      { label: "app-ci workflow", href: `${APP}/.github/workflows/app-ci.yaml` },
      { label: "Jenkinsfile", href: `${APP}/Jenkinsfile` },
    ],
    follow: { label: "How delivery works", href: "/ci-cd" },
  },
  {
    id: "promotion",
    name: "Promotion",
    title: "Promote the digest, never rebuild.",
    body: [
      "Jenkins opens a pull request in the GitOps repository that changes one environment's image digest. Argo CD applies what is merged; CI never applies the application's manifests, and a rollback is a pull request too.",
      "Dev merges itself once its checks pass. Staging needs a person, and OWASP ZAP scans it afterwards. Production needs a signed QA attestation on the same digest. On 20 December, dev and staging ran the same image and production had none yet.",
    ],
    changes: ["The GitOps repository", "Argo CD", "Three environments: dev, staging and production"],
    facts: [
      { label: "Environments", value: "dev · staging · prod" },
      { label: "Images per change", value: "1" },
      { label: "Merged by a person", value: "staging, prod" },
    ],
    alt: "The GitOps repository joins GitHub. Jenkins sends it a digest change, and Argo CD on the platform applies it to three environment tiles: dev and staging hold the same image, and production is still empty.",
    evidence: [
      { label: "Jenkinsfile.deliver", href: `${APP}/Jenkinsfile.deliver` },
      { label: "Environment overlays", href: `${GITOPS}/apps/mnmsw-api-spec/overlays` },
    ],
    follow: { label: "Follow one real run, from merge to staging", href: "/ci-cd/run" },
  },
  {
    id: "guard-rails",
    name: "Guard rails",
    title: "The cluster checks again.",
    body: [
      "Kyverno stands in front of the application's pods. It refuses an image the pipeline did not sign, and in production one without the QA attestation. Baseline policies warn about risky settings such as privileged pods or missing limits.",
      "Secrets that live in Git are Sealed Secrets, encrypted for this cluster, and HashiCorp Vault runs in the cluster too. Linkerd is installed, with mutual TLS shown in a demo namespace; the application namespaces are not meshed yet.",
    ],
    changes: ["Kyverno admission, in front of the environments", "Sealed Secrets and Vault"],
    facts: [
      { label: "Signing", value: "Cosign" },
      { label: "Admission", value: "Kyverno" },
      { label: "Secrets in Git", value: "Sealed" },
    ],
    alt: "A wall with a shield stands between Argo CD and the three environments. An unsigned image stops at the wall. A safe and a sealed envelope sit at the far corner of the platform.",
    evidence: [
      { label: "Image verification policies", href: `${GITOPS_FILE}/platform/kyverno/extras/policies.yaml` },
      { label: "platform/sealed-secrets", href: `${GITOPS}/platform/sealed-secrets` },
    ],
    follow: { label: "See what the cluster answered to four requests", href: "/devsecops/admission" },
  },
  {
    id: "access",
    name: "Who gets in",
    title: "Who gets in, and what they see.",
    body: [
      "The private dashboard is only on the tailnet. It signs people in with Keycloak, and its API then checks that they are in the read-only group. Argo CD signs people in through Keycloak too.",
      "The operations API reads only Node objects from Kubernetes, plus signals from Prometheus. The public site gets one aggregate status with the time it was checked, and nothing more.",
    ],
    changes: ["Keycloak", "The private dashboard", "Its read-only operations API"],
    facts: [
      { label: "Dashboard network", value: "Tailnet" },
      { label: "Sign-in", value: "Keycloak" },
      { label: "Public site sees", value: "One status" },
    ],
    alt: "The administrator's laptop reaches Keycloak and the private dashboard at the near corner of the platform. The dashboard's API reads node status from the control plane below.",
    evidence: [
      { label: "platform/identity", href: `${GITOPS}/platform/identity` },
      { label: "Read-only collector", href: `${APP}/app/live_sources.py` },
    ],
    follow: { label: "Identity, secrets and the mesh", href: "/kubernetes" },
  },
  {
    id: "signals",
    name: "Signals",
    title: "Observe what actually runs.",
    body: [
      "Grafana Alloy runs on every node, control planes included, and ships container logs to Loki straight from the node, so logs keep flowing when the API server is the problem.",
      "An OpenTelemetry Collector is the one address for application telemetry: traces go to Tempo, logs to Loki and metrics to Prometheus, which runs with Alertmanager and Grafana.",
    ],
    changes: ["Alloy on every node", "Prometheus, Loki and Tempo", "The OpenTelemetry Collector"],
    facts: [
      { label: "Metrics", value: "Prometheus" },
      { label: "Logs", value: "Loki" },
      { label: "Traces", value: "Tempo" },
    ],
    alt: "A small light on every virtual machine stands for Alloy. Lines carry logs up to three columns on the platform, with a funnel beside them for the collector.",
    evidence: [
      { label: "Alloy values", href: `${GITOPS_FILE}/platform/alloy/values.yaml` },
      { label: "Collector values", href: `${GITOPS_FILE}/platform/opentelemetry/values.yaml` },
    ],
    follow: { label: "Observability", href: "/observability" },
  },
  {
    id: "backups",
    name: "Backups",
    title: "Backups, with their limit.",
    body: [
      "Longhorn backs up the data volumes to a SeaweedFS bucket every night. Velero backs up Kubernetes objects to another bucket: its first backup and restore, of objects only, worked on 20 December, and its schedules are still paused.",
      "Both buckets are on the same host as the cluster. That undoes a mistake; it does not survive losing the machine.",
    ],
    changes: ["Two SeaweedFS buckets", "Longhorn's nightly volume backups", "Velero, for Kubernetes objects", "The host as the failure boundary"],
    facts: [
      { label: "Volume backups", value: "Nightly" },
      { label: "Velero backups", value: "1, by hand" },
      { label: "Copies off the host", value: "None" },
    ],
    alt: "Two buckets sit at the front corner of the platform. A line carries Longhorn's volume backups up to one, and Velero's object backup goes to the other. A dashed red outline around the host marks that all of it, backups included, is on one machine.",
    evidence: [
      { label: "Velero values", href: `${GITOPS_FILE}/platform/velero/values.yaml` },
      { label: "platform/longhorn", href: `${GITOPS}/platform/longhorn` },
    ],
    follow: { label: "Velero's first backup and restore, compared object by object", href: "/kubernetes/restore-drill" },
  },
  {
    id: "whole",
    name: "The whole picture",
    title: "The whole platform, on one host.",
    body: [
      "A change is built once, signed, and promoted by pull request. Argo CD applies it and Kyverno checks it again. Requests reach the web pod through Traefik, people reach the private views through Tailscale and Keycloak, and every node reports to the observability stack.",
      "It is a lab, and its limits are written down: one physical host, no image in production as of 20 December, and backups that stay on the machine.",
    ],
    changesTitle: "In the picture",
    changes: ["Delivery: GitHub, Jenkins, Nexus and Argo CD", "Runtime: Kubernetes on seven virtual machines", "Controls: Kyverno, Sealed Secrets and Vault", "Signals and backups: Prometheus, Loki, Tempo and Velero"],
    facts: [
      { label: "Nodes", value: "7" },
      { label: "Environments", value: "3" },
      { label: "Physical hosts", value: "1" },
    ],
    alt: "Every layer at once: GitHub at the top left, the platform services above the cluster, seven virtual machines on one host, the request path at the left and the backup buckets at the front.",
    evidence: [
      { label: "Application repository", href: `${APP_TREE}/` },
      { label: "GitOps repository", href: `${GITOPS}/` },
    ],
    follow: { label: "The decisions behind it, and their limits", href: "/decisions" },
  },
];

export function tourStepIndex(id: string | null): number {
  const index = TOUR_STEPS.findIndex((step) => step.id === id);
  return index < 0 ? 0 : index;
}
