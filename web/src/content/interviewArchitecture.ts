import { EDGES, FLOWS, NODES, nodeById, type ArchNode } from "./architecture";
import { CLUSTER_NOTE, CLUSTER_ROLES, ROLE_ROWS, ROLE_RULE, STACK_SOURCES, STACK_UNDOCUMENTED } from "./infrastructure";
import { need, type Question } from "./interviewKit";

/**
 * The questions about /architecture: one for each part on the map (its one sentence, the limit the map states for it, the
 * files behind it and the page that shows it working), one for each of the four paths drawn across it, and three about who
 * can do what, what the nodes are for and what the public repositories leave out. Same rule as interviewKit.ts.
 */
const MAP = { label: "The architecture map", href: "/architecture" };

/** The only new words: one question for each part on the map, by its id. A part without one fails the build. */
const NODE_QUESTIONS: Record<string, string> = {
  "app-repo": "What lives in the application repository?",
  "gitops-repo": "What is in the GitOps repository?",
  tailnet: "How does a reviewer reach the private interfaces?",
  jenkins: "What does Jenkins do for each commit?",
  sonarqube: "What does SonarQube do, and what happens when its gate fails?",
  nexus: "Where do the signed images live?",
  argocd: "What does Argo CD do?",
  tailscale: "What does the Tailscale subnet router do?",
  metallb: "What gives services their addresses on the lab network?",
  traefik: "What routes web traffic into the cluster?",
  "lab-dns": "How do the lab's private names resolve?",
  keycloak: "Which services use single sign-on?",
  "cert-manager": "Who issues the certificates for the web interfaces?",
  "trust-manager": "How do workloads come to trust the private certificate authority?",
  "sealed-secrets": "How do secrets get into Git safely?",
  vault: "Is Vault in use?",
  kyverno: "What does Kyverno refuse?",
  site: "Where does this site run?",
  homepage: "What is Homepage?",
  "mesh-demo": "How far does the service mesh go?",
  prometheus: "What scrapes the metrics and evaluates the alerts?",
  grafana: "Where are metrics, logs and traces looked at?",
  loki: "Where are logs stored?",
  alloy: "What ships the pod logs?",
  tempo: "Where are traces stored?",
  otel: "Where do applications send traces and logs?",
  longhorn: "What provides replicated volumes, and how are they backed up?",
  seaweedfs: "What does object storage hold, and what does it not protect against?",
  cnpg: "What runs PostgreSQL?",
  velero: "What backs up the Kubernetes objects?",
};

const FLOW_QUESTIONS: Record<string, string> = {
  delivery: "How does a commit reach the running site?",
  access: "How does a reviewer get in?",
  signals: "Where do logs, traces and metrics end up?",
  recovery: "Where do backups go?",
};

function nodeQuestion(node: ArchNode): Question {
  return {
    id: `architecture-${node.id}`,
    topic: "architecture",
    question: need(NODE_QUESTIONS[node.id], `question for the architecture node "${node.id}"`),
    // The map prints the sentence under the part's name, so the name comes first: "Loki: Stores the logs."
    answer: [`${node.label}: ${node.what}`],
    ...(node.scope ? { limit: node.scope } : {}),
    sources: node.evidence,
    follow: node.follow ?? MAP,
  };
}

/** The path as the map draws it: its own sentence, then each step as "from to to (what travels)". */
function flowQuestions(): Question[] {
  return FLOWS.map((flow) => ({
    id: `architecture-path-${flow.id}`,
    topic: "architecture",
    question: need(FLOW_QUESTIONS[flow.id], `question for the architecture path "${flow.id}"`),
    answer: [
      flow.blurb,
      flow.edges
        .map((id) => {
          const edge = need(EDGES.find((candidate) => candidate.id === id), `edge "${id}" of the path "${flow.id}"`);
          return `${nodeById(edge.from).label} to ${nodeById(edge.to).label} (${edge.label})`;
        })
        .join("; ") + ".",
    ],
    sources: [],
    follow: MAP,
  }));
}

export const ARCHITECTURE_QUESTIONS: Question[] = [
  ...NODES.map(nodeQuestion),
  ...flowQuestions(),
  {
    id: "architecture-nodes",
    topic: "architecture",
    question: "What do the control planes and the workers do?",
    answer: [...CLUSTER_ROLES.map((role) => `${role.title}: ${role.count}. ${role.line}`), CLUSTER_NOTE],
    sources: STACK_SOURCES.filter((source) => source.label === "Bootstrap with kubeadm"),
    follow: MAP,
  },
  {
    id: "architecture-access-roles",
    topic: "architecture",
    question: "Who can do what in the cluster?",
    answer: [ROLE_RULE, ...ROLE_ROWS.map((row) => `${row.group}: ${row.role}. Where: ${row.where}.`)],
    sources: STACK_SOURCES.filter((source) => source.label === "docs/rbac.md"),
    follow: MAP,
  },
  {
    id: "architecture-undocumented",
    topic: "architecture",
    question: "What is not in the public repositories?",
    answer: [STACK_UNDOCUMENTED],
    sources: [],
    follow: MAP,
  },
];
