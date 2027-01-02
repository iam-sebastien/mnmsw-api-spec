/**
 * The first Velero backup and restore, for /kubernetes/restore-drill. Same rules as platform.ts.
 *
 * Run on 2026-12-20 between 13:50 and 13:53 UTC, with the API servers checked before each step (they did not
 * restart). Every number and quoted message below is what the cluster reported; the manifests are the ones applied.
 */
import type { Evidence } from "./platform";

export const DRILL_PATH = "/kubernetes/restore-drill";
export const DRILL_DATE = "2026-12-20";

/** The page's sections, in order: each is an anchor other pages may link to. */
export const DRILL_SECTIONS = ["steps", "compared", "left-out", "learned", "manifests", "limits"] as const;

const K8S = "https://github.com/iam-sebastien/mnmsw-k8s/blob/main";

export const DRILL_FACTS = [
  { label: "Backed up", value: "18 objects in 11 s" },
  { label: "Restored", value: "11 objects in 16 s" },
  { label: "Differences", value: "None unplanned" },
  { label: "Pods started", value: "0" },
];

export interface DrillStep {
  id: string;
  time: string;
  title: string;
  body: string;
}

export const DRILL_STEPS: DrillStep[] = [
  {
    id: "backup",
    time: "13:50:24",
    title: "Back up the dev environment's objects",
    body: "Velero had never made a backup: both of its schedules were created paused, to stay paused until one backup and one restore had worked. This one took app-dev's objects only (no volumes, no Secrets, no events) into its bucket. It completed at 13:50:35 with 18 of 18 objects, no warnings and no errors, and is kept until 27 December.",
  },
  {
    id: "restore",
    time: "13:51:47",
    title: "Restore them beside the original",
    body: "Into a new namespace, restore-drill, so nothing live could be overwritten. A restore rule set every Deployment to 0 replicas, so no pod started and no image was pulled on the cluster's slow disk. It completed at 13:52:03: 11 objects restored, one warning, no errors.",
  },
  {
    id: "compare",
    time: "13:52",
    title: "Compare each object with the live one",
    body: "The restored objects were read back and compared field by field with the running ones in app-dev. Argo CD's dev application stayed Synced and Healthy: the copies carried app-dev's tracking marks, which do not match their new namespace, so Argo CD did not adopt them.",
  },
  {
    id: "clean-up",
    time: "13:52:40",
    title: "Delete the copy",
    body: "The scratch namespace was gone at 13:52:58. The backup and the restore record are kept as evidence; the schedules are still paused.",
  },
];

export type Outcome = "Identical" | "Expected difference" | "Finding";

export interface Comparison {
  object: string;
  outcome: Outcome;
  detail: string;
}

export const COMPARISONS: Comparison[] = [
  { object: "Deployment", outcome: "Identical", detail: "The pod template, image digest included, is identical. Replicas went from 1 to 0, as the restore rule said." },
  { object: "Service", outcome: "Identical", detail: "Ports and selector identical. It received a new cluster IP, as every restored Service does." },
  { object: "ServiceAccount", outcome: "Identical", detail: "Identical, token mounting setting included." },
  { object: "Two RoleBindings", outcome: "Identical", detail: "The same role for the same two groups." },
  { object: "LimitRange and ResourceQuota", outcome: "Identical", detail: "The namespace's default limits and its quota came back unchanged." },
  { object: "SealedSecret (registry pull)", outcome: "Finding", detail: "The encrypted data is identical, but the controller could not decrypt it in the new namespace: \"no key could decrypt secret (.dockerconfigjson)\"." },
  { object: "Namespace", outcome: "Finding", detail: "Velero created it bare, without app-dev's Pod Security labels." },
  { object: "kube-root-ca.crt", outcome: "Expected difference", detail: "The one warning: Kubernetes creates this ConfigMap in every new namespace, so the restore found it there already." },
];

export interface LeftOut {
  what: string;
  why: string;
}

export const LEFT_OUT: LeftOut[] = [
  { what: "Secrets and events, from the backup", why: "A Velero backup is plain JSON in a bucket: Secrets there would be readable by anyone with the bucket key. They come back from Git as SealedSecrets." },
  { what: "The Ingress and the certificate, from the restore", why: "Backed up, but a copy would compete with dev for its host name and ask for a second certificate." },
  { what: "ReplicaSets, pods and endpoints, from the restore", why: "Backed up, but Kubernetes recreates them from the Deployment and the Service." },
  { what: "Volumes", why: "app-dev has none. Volume data has its own drill: on 2026-12-11 a Longhorn backup came back into a scratch volume and its files matched." },
];

export interface Lesson {
  title: string;
  body: string;
}

export const LESSONS: Lesson[] = [
  {
    title: "A sealed secret belongs to its namespace",
    body: "Sealed Secrets binds each value to a namespace and a name, so a copy cannot be read anywhere else. That is the point of it, and it means an application restored into a different namespace needs its pull secret sealed again for that namespace. Restored into app-dev, the same object decrypts.",
  },
  {
    title: "Objects alone do not bring the namespace back",
    body: "This backup left out cluster-scoped objects, so the namespace was not in it and came back without its Pod Security labels. Here namespaces come from Git, and the daily schedule, once unpaused, includes cluster-scoped objects. The order for a real restore is: Git first, then Velero.",
  },
];

export const BACKUP_MANIFEST = `apiVersion: velero.io/v1
kind: Backup
metadata:
  name: drill-app-dev-20261220
  namespace: backup-system
spec:
  storageLocation: default
  ttl: 168h0m0s
  includedNamespaces: ["app-dev"]
  includeClusterResources: false
  snapshotVolumes: false
  defaultVolumesToFsBackup: false
  excludedResources: ["secrets", "events", "events.events.k8s.io"]`;

export const RESTORE_MANIFEST = `apiVersion: velero.io/v1
kind: Restore
metadata:
  name: drill-app-dev-20261220
  namespace: backup-system
spec:
  backupName: drill-app-dev-20261220
  includedNamespaces: ["app-dev"]
  namespaceMapping:
    app-dev: restore-drill
  restorePVs: false
  excludedResources:
    - ingresses.networking.k8s.io
    - certificates.cert-manager.io
    - certificaterequests.cert-manager.io
    - replicasets.apps
    - pods
    - endpoints
    - endpointslices.discovery.k8s.io
    - events
    - events.events.k8s.io
  # One rule in this ConfigMap: every Deployment gets "replicas: 0".
  resourceModifier:
    kind: ConfigMap
    name: drill-replicas-zero`;

export const DRILL_LIMITS: Lesson[] = [
  { title: "Objects, not data", body: "No volume came back in this drill, and the application was not started on the copy." },
  { title: "Same host, same disk", body: "The bucket lives on the machine it protects. This shows a mistake can be undone; it says nothing about losing the host." },
  { title: "One small namespace", body: "Eighteen objects say nothing about how long a full restore takes." },
  { title: "Still paused", body: "Velero's schedules have not run yet: this was one backup made by hand. Longhorn's nightly volume backups do run." },
];

export const DRILL_SOURCES: Evidence[] = [
  { label: "The two paused schedules", href: `${K8S}/platform/velero/extras/schedules.yaml` },
  { label: "Velero settings and notes", href: `${K8S}/platform/velero/values.yaml` },
  { label: "The backup plan and its limits", href: `${K8S}/docs/phase-4-resilience.md` },
];
