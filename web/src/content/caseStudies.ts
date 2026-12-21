export interface CaseStudy {
  id: "platform" | "delivery" | "observability";
  category: string;
  title: string;
  summary: string;
  metric: string;
  metricLabel: string;
  tools: string[];
  challenge: string;
  contribution: string;
  decision: string;
  result: string;
  scope: string;
  detailHref: string;
  detailLabel: string;
  sourceHref: string;
  sourceLabel: string;
}

export const CASE_STUDIES: CaseStudy[] = [
  {
    id: "platform",
    category: "Platform architecture",
    title: "A Kubernetes platform on Proxmox.",
    summary: "Built a multi-node cluster and made its platform components reproducible through GitOps.",
    metric: "7 nodes",
    metricLabel: "3 control planes · 4 workers",
    tools: ["Kubernetes", "Proxmox", "kubeadm", "Argo CD"],
    challenge: "Create a realistic environment for running applications and platform services, with a clear record of how the cluster is assembled.",
    contribution: "I built the nodes as Proxmox virtual machines, bootstrapped Kubernetes with kubeadm and organized the platform into Argo CD applications in a public Git repository.",
    decision: "I used a root Argo CD application to manage the platform components. This keeps changes reviewable in Git and gives each component its own configuration to maintain.",
    result: "The lab runs three control-plane nodes and four workers. The declared platform includes storage, application delivery and observability components.",
    scope: "The virtual machines share a physical host. The node count demonstrates cluster design and operation, with a single-host failure boundary.",
    detailHref: "/kubernetes",
    detailLabel: "Read the Kubernetes walkthrough",
    sourceHref: "https://github.com/iam-sebastien/mnmsw-k8s/tree/main/clusters/homelab",
    sourceLabel: "Inspect the GitOps configuration",
  },
  {
    id: "delivery",
    category: "Delivery engineering",
    title: "One image from merge to staging.",
    summary: "Connected application builds to GitOps promotion and documented a real release from commit to staging.",
    metric: "1h 46m",
    metricLabel: "Merge to staging validation",
    tools: ["Jenkins", "GitHub Actions", "Argo CD", "GitOps"],
    challenge: "Make it possible to trace the version running in each environment back to the change that produced it.",
    contribution: "I built a Jenkins pipeline that produces one image per commit and uses GitOps pull requests to promote that image between environments. GitHub Actions checks pull requests.",
    decision: "I promoted the same image digest from development to staging. Development promotion can merge automatically, while staging requires a person to merge the pull request.",
    result: "For build 24, the recorded change reached staging validation in 1 hour and 46 minutes. The run has a timeline with links to its pull requests and pipeline definition.",
    scope: "This run reached development and staging. The record does not claim a production deployment.",
    detailHref: "/ci-cd/run",
    detailLabel: "Read the release timeline",
    sourceHref: "https://github.com/iam-sebastien/mnmsw-api-spec/pull/70",
    sourceLabel: "Inspect the original pull request",
  },
  {
    id: "observability",
    category: "Observability",
    title: "A shared view of platform health.",
    summary: "Set up metrics, logs and traces with a consistent path for applications to send telemetry.",
    metric: "3 signals",
    metricLabel: "Metrics · logs · traces",
    tools: ["Prometheus", "Loki", "Tempo", "OpenTelemetry"],
    challenge: "Make platform behavior understandable across applications and cluster components, with a consistent way to collect different types of telemetry.",
    contribution: "I deployed Prometheus and Grafana for metrics, Alloy and Loki for logs, and an OpenTelemetry Collector in front of Tempo for traces.",
    decision: "I used a collector gateway for application telemetry so applications can send to one address while backend configuration stays in the platform repository.",
    result: "The platform has declared paths for metrics, logs and traces. The public walkthrough explains each component and links to its configuration.",
    scope: "This application does not yet have a declared Prometheus scrape target. The public page shows an aggregate status, with detailed telemetry kept private.",
    detailHref: "/observability",
    detailLabel: "Read the observability walkthrough",
    sourceHref: "https://github.com/iam-sebastien/mnmsw-k8s/blob/main/platform/opentelemetry/values.yaml",
    sourceLabel: "Inspect the collector configuration",
  },
];
