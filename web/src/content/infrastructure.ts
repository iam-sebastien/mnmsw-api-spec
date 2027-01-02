/**
 * The machines and the network under the cluster, as six layers from the visitor's device down to the hardware. The interview
 * questions about the nodes and the access roles read it; the page that drew it as a stack was deleted at the owner's word.
 *
 * Read on INFRA_CHECKED_ON from the running cluster (`kubectl get nodes`, the Tailscale operator's resources, the role
 * bindings) and from the tailnet (`tailscale status`), and matched to the public repositories wherever they document it.
 * The same rules as architecture.ts: no hostnames, addresses, node names, tailnet name or hardware specs. The server's model
 * is named because the owner stated it on 2026-12-22. The rows the repositories do not document are the HAProxy pair and
 * the hardware, and the answer says so.
 */
import { FOUNDATION } from "./architecture";
import { GITOPS, GITOPS_FILE, type Evidence } from "./platform";

export const INFRA_CHECKED_ON = "2026-12-21";

export type StackLayerId = "outside" | "ways" | "front" | "cluster" | "virtual" | "hardware";

export interface StackBox {
  title: string;
  line: string;
}

export interface StackLayer {
  id: StackLayerId;
  title: string;
  kicker: string;
  /** Empty for the Kubernetes layer, which the component draws from CLUSTER_ROLES and the services map's lanes. */
  boxes: StackBox[];
}

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const NODE_COUNT = FOUNDATION.controlPlanes + FOUNDATION.workers;

export const STACK: StackLayer[] = [
  {
    id: "outside", title: "Outside", kicker: "Invited only",
    boxes: [
      { title: "Invited device", line: "A laptop or phone the lab has invited. Invitations are not self-service." },
      { title: "Tailscale network", line: "An encrypted mesh. The nodes, routers and admin interfaces below are all members." },
    ],
  },
  {
    id: "ways", title: "Ways in", kicker: "Four doors, all running in the cluster",
    boxes: [
      { title: "API proxy", line: "kubectl as yourself. Your Tailscale group becomes a Kubernetes role." },
      { title: "Subnet router", line: "Opens the API address and a small lab range to invited devices." },
      { title: "Admin interfaces", line: "Argo CD, Longhorn, Prometheus, Vault and more appear on the tailnet as devices of their own." },
      { title: "Traefik", line: "The web interfaces, at private names, over TLS from the lab's own certificate authority." },
    ],
  },
  {
    id: "front", title: "API front door", kicker: "Outside the cluster",
    boxes: [
      { title: "HAProxy and Keepalived", line: "A primary and a backup virtual machine hold one API address and pass requests to the control planes." },
    ],
  },
  { id: "cluster", title: "Kubernetes", kicker: `${WORDS[NODE_COUNT]} nodes, joined with kubeadm`, boxes: [] },
  {
    id: "virtual", title: "Virtual machines", kicker: "Proxmox VE",
    boxes: [
      { title: "Proxmox VE", line: `${FOUNDATION.host} runs all ${WORDS[NODE_COUNT]} nodes and both API front-door machines as virtual machines.` },
    ],
  },
  {
    id: "hardware", title: "Hardware", kicker: "One machine",
    boxes: [
      { title: "Dell PowerEdge R740", line: "The nodes, both front-door machines, their volumes and backups sit on it, so it is the lab's single point of failure." },
    ],
  },
];

export const CLUSTER_ROLES = [
  { id: "cp", title: "Control plane", count: FOUNDATION.controlPlanes, line: "Run the API server and decide what runs where." },
  { id: "worker", title: "Workers", count: FOUNDATION.workers, line: "Run the workloads." },
] as const;

export const CLUSTER_NOTE = "Flannel carries pod traffic. Every node is also a member of the tailnet.";

/** The repository's own table (docs/rbac.md): each Tailscale group, the Kubernetes role it gets, and where. */
export const ROLE_ROWS = [
  { group: "platform-admins", role: "cluster-admin", where: "The whole cluster" },
  { group: "readonly", role: "view", where: "The whole cluster" },
  { group: "sre", role: "admin", where: "app-prod, gitops-system, logging, monitoring" },
  { group: "sre", role: "edit", where: "app-dev, app-staging" },
  { group: "developers", role: "edit", where: "app-dev, app-staging" },
  { group: "developers", role: "view", where: "app-prod, gitops-system, logging, monitoring" },
] as const;

export const ROLE_RULE =
  "Access is by Tailscale group. Nobody is bound as an individual, and removing someone from a group ends their access at once.";

export const INFRA_NOTE = `The machine and network rows were read from the running cluster and the Tailscale network on ${INFRA_CHECKED_ON}. Names and addresses are left out.`;

export const STACK_SOURCES: Evidence[] = [
  { label: "docs/rbac.md", href: `${GITOPS_FILE}/docs/rbac.md` },
  { label: "API proxy", href: `${GITOPS_FILE}/platform/tailscale/proxygroup-homelab-cluster.yaml` },
  { label: "Subnet router", href: `${GITOPS_FILE}/platform/tailscale-subnet-router/connector.yaml` },
  { label: "An admin interface (Vault)", href: `${GITOPS_FILE}/platform/vault/extras/tailscale-ui.yaml` },
  { label: "Traefik", href: `${GITOPS}/platform/traefik` },
  { label: "Bootstrap with kubeadm", href: `${GITOPS_FILE}/docs/bootstrap.md` },
];

export const STACK_UNDOCUMENTED =
  "The HAProxy and Keepalived pair and the server model are not in the public repositories. The pair's row comes from the tailnet, where two such machines, a primary and a backup, are online. That both are virtual machines, and that everything runs on one Dell PowerEdge R740, is the owner's word, not something read from the cluster.";
