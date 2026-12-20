/**
 * The six layers in the home page's orbit. Same rule as platform.ts: every statement is in the public repositories
 * (the source links) or was checked read-only on the cluster on VERIFIED_ON, and nothing names a host, address or node.
 */
import type { Evidence, Fact } from "./platform";

const APP = "https://github.com/iam-sebastien/mnmsw-api-spec/blob/main";
const GITOPS = "https://github.com/iam-sebastien/mnmsw-k8s/tree/main";
const GITOPS_FILE = "https://github.com/iam-sebastien/mnmsw-k8s/blob/main";

export type LayerId = "foundation" | "traffic" | "delivery" | "security" | "data" | "signals";

export interface PlatformLayer {
  id: LayerId;
  /** Short name for the index row. */
  name: string;
  title: string;
  line: string;
  facts: [Fact, Fact, Fact];
  page: { href: string; label: string };
  source: Evidence;
}

export const LAYERS: PlatformLayer[] = [
  {
    id: "foundation",
    name: "Foundation",
    title: "Seven virtual machines, one cluster.",
    line: "Three control-plane and four worker nodes on Proxmox, joined with kubeadm. After bootstrap, Argo CD manages the rest from Git.",
    facts: [
      { label: "Control plane", value: "3 nodes" },
      { label: "Workers", value: "4 nodes" },
      { label: "Kubernetes", value: "v1.34" },
    ],
    page: { href: "/kubernetes", label: "Inside the cluster" },
    source: { label: "clusters/homelab", href: `${GITOPS}/clusters/homelab` },
  },
  {
    id: "traffic",
    name: "Traffic",
    title: "Lab traffic in, administration on the tailnet.",
    line: "MetalLB and Traefik serve the lab network. Administration goes through Tailscale, and certificates come from the lab's own CA.",
    facts: [
      { label: "Ingress", value: "Traefik" },
      { label: "Load balancer", value: "MetalLB" },
      { label: "Remote access", value: "Tailscale" },
    ],
    page: { href: "/kubernetes", label: "How traffic flows" },
    source: { label: "platform/traefik", href: `${GITOPS}/platform/traefik` },
  },
  {
    id: "delivery",
    name: "Delivery",
    title: "Build once. Promote the digest.",
    line: "One Jenkins run per commit builds, scans and signs the image. Promotion is a pull request in the GitOps repository.",
    facts: [
      { label: "CI", value: "Jenkins" },
      { label: "Registry", value: "Nexus" },
      { label: "CD", value: "Argo CD" },
    ],
    page: { href: "/ci-cd", label: "How delivery works" },
    source: { label: "Jenkinsfile", href: `${APP}/Jenkinsfile` },
  },
  {
    id: "security",
    name: "Security",
    title: "Controls that travel with the artifact.",
    line: "Cosign signs the image and attests its SBOM. Kyverno refuses the application's pods unless the signature checks out.",
    facts: [
      { label: "Signing", value: "Cosign" },
      { label: "SBOM", value: "CycloneDX" },
      { label: "Admission", value: "Kyverno" },
    ],
    page: { href: "/devsecops", label: "The security controls" },
    source: { label: "Image policies", href: `${GITOPS_FILE}/platform/kyverno/extras/policies.yaml` },
  },
  {
    id: "data",
    name: "Data",
    title: "State, with its limits written down.",
    line: "Longhorn volumes, SeaweedFS object storage and CloudNativePG. Longhorn backs up the data volumes nightly, to a bucket on the same host; Velero, for objects, has had one backup and restore.",
    facts: [
      { label: "Volumes", value: "Longhorn" },
      { label: "Objects", value: "SeaweedFS" },
      { label: "Backups", value: "Velero" },
    ],
    page: { href: "/kubernetes", label: "Storage and backups" },
    source: { label: "Velero values", href: `${GITOPS_FILE}/platform/velero/values.yaml` },
  },
  {
    id: "signals",
    name: "Signals",
    title: "Observe what is actually running.",
    line: "Prometheus, Loki and Tempo, with one OpenTelemetry address in front. The public status says when it is out of date.",
    facts: [
      { label: "Metrics", value: "Prometheus" },
      { label: "Logs", value: "Loki" },
      { label: "Traces", value: "Tempo" },
    ],
    page: { href: "/observability", label: "Observability" },
    source: { label: "Collector values", href: `${GITOPS_FILE}/platform/opentelemetry/values.yaml` },
  },
];
