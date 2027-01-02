/**
 * Four admission requests sent to the real cluster, for /devsecops/admission. Same rules as platform.ts.
 *
 * Recorded on 2026-12-20 between 13:38 and 13:41 UTC with `kubectl create --dry-run=server`, one request at a time:
 * the API server ran every admission check and stored nothing. The answers are quoted as the cluster gave them, with
 * line breaks added, the private registry's hostname replaced by <private registry>, and the parts marked … cut: the
 * local file path, the Kyverno webhook's internal name and the end of the digest.
 */
import type { Evidence } from "./platform";
import { RUN_DIGEST } from "./run";

export const ADMISSION_PATH = "/devsecops/admission";
export const ADMISSION_RECORDED = { date: "2026-12-20", from: "13:38", to: "13:41" };

/** The page's sections, in order: each is an anchor other pages may link to. */
export const ADMISSION_SECTIONS = ["requests", "layers", "limits"] as const;

const K8S = "https://github.com/iam-sebastien/mnmsw-k8s/blob/main";
const K8S_TREE = "https://github.com/iam-sebastien/mnmsw-k8s/tree/main";
const POLICIES = { label: "Kyverno policies", href: `${K8S}/platform/kyverno/extras/policies.yaml` };
const POD_SECURITY = { label: "Pod Security levels", href: `${K8S}/platform/namespaces/kustomization.yaml` };
const NATIVE = { label: "Native policies", href: `${K8S_TREE}/platform/admission-policies` };

const IMAGE = `<private registry>/mnmsw-api-spec@${RUN_DIGEST.slice(0, 19)}…`;

export type Verdict = "Refused" | "Admitted" | "Admitted, with warnings";

export interface AdmissionRequest {
  id: string;
  title: string;
  namespace: string;
  /** The lines of the pod that matter for this request. */
  sent: string[];
  verdict: Verdict;
  /** What made the decision. */
  decidedBy: string;
  /** The cluster's answer, quoted. */
  answer: string[];
  why: string;
  evidence: Evidence[];
}

export const ADMISSION_REQUESTS: AdmissionRequest[] = [
  {
    id: "production-without-qa",
    title: "The image staging runs, sent to production",
    namespace: "app-prod",
    sent: [`image: ${IMAGE}`, "# signed by the pipeline; no QA sign-off yet"],
    verdict: "Refused",
    decidedBy: "Kyverno, verify-mnmsw-api-spec-qa-attestation",
    answer: [
      "Error from server: … admission webhook \"…verify-mnmsw-api-spec-qa-attestation\" denied the request:",
      "Policy verify-mnmsw-api-spec-qa-attestation failed: production mnmsw-api-spec images must carry a valid signed QA attestation for this digest.;",
      `verification details: image "${IMAGE}", attestor "qa", attestation "qaPassed": failed to verify cosign signatures: no matching attestations: accepted signatures do not match threshold, Found: 0, Expected 1`,
    ],
    why: "This digest passed the ZAP scan in staging, but nobody has signed off its QA yet. Production needs that sign-off as an attestation on this exact digest, signed with the QA key, which is separate from the build key. The build signature was fine; the QA one was missing.",
    evidence: [POLICIES, { label: "The run that built it", href: "/ci-cd/run" }],
  },
  {
    id: "dev-signed",
    title: "The same pod, sent to dev",
    namespace: "app-dev",
    sent: [
      `image: ${IMAGE}`,
      "labels: app.kubernetes.io/name",
      "runAsNonRoot: true, capabilities dropped, CPU and memory limits",
    ],
    verdict: "Admitted",
    decidedBy: "every check passed, with no warnings",
    answer: ["pod/admission-demo"],
    why: "Dev and staging need only the pipeline's build signature, and this image has it. The pod also meets every other rule, so the cluster said nothing. This is the control: the refusal in production was about QA, not about the image.",
    evidence: [POLICIES],
  },
  {
    id: "privileged",
    title: "The same image, privileged",
    namespace: "app-dev",
    sent: [`image: ${IMAGE}`, "securityContext:", "  privileged: true"],
    verdict: "Refused",
    decidedBy: "Pod Security, baseline level",
    answer: [
      "Error from server (Forbidden): … pods \"admission-demo\" is forbidden: violates PodSecurity \"baseline:latest\": privileged (container \"app\" must not set securityContext.privileged=true)",
    ],
    why: "Pod Security is built into the API server and enforces its baseline level on the application namespaces, so a privileged pod never reaches Kyverno. A valid signature does not help: the checks are independent, and any one of them can refuse.",
    evidence: [POD_SECURITY],
  },
  {
    id: "public-latest",
    title: "nginx:latest from Docker Hub",
    namespace: "app-dev",
    sent: ["image: nginx:latest", "# no labels, no securityContext, no limits"],
    verdict: "Admitted, with warnings",
    decidedBy: "warnings only, by design",
    answer: [
      "Warning: would violate PodSecurity \"restricted:latest\": allowPrivilegeEscalation != false (container \"web\" must set securityContext.allowPrivilegeEscalation=false), unrestricted capabilities (container \"web\" must set securityContext.capabilities.drop=[\"ALL\"]), runAsNonRoot != true (pod or container \"web\" must set securityContext.runAsNonRoot=true)",
      "Warning: Validation failed for ValidatingAdmissionPolicy 'require-run-as-non-root' with binding 'require-run-as-non-root-warn': Containers should set securityContext.runAsNonRoot: true so the kubelet refuses an image that would run as root. Not asserted on: web",
      "Warning: Validation failed for ValidatingAdmissionPolicy 'disallow-latest-tag' with binding 'disallow-latest-tag-warn': Images need an explicit tag other than latest (or a digest), so a pod restart is never a silent upgrade. Offending containers: web (nginx:latest)",
      "Warning: Policy require-app-labels failed: Pods in app-* namespaces need the label app.kubernetes.io/name (what dashboards and alerts select on).",
      "Warning: Policy restrict-image-registry failed: Images in app-* namespaces must come from <private registry> (built, scanned and signed by the pipeline).",
    ],
    why: "This pod would run. The rules it breaks warn and audit on purpose, while what they find is worked down, because a rule that denies by mistake can stop a Deployment from replacing a pod. Kyverno also filled in the RuntimeDefault seccomp profile before Pod Security looked, which is why seccomp is not in the warnings.",
    evidence: [NATIVE, POLICIES, { label: "Why warn first", href: `${K8S}/docs/policy.md#why-warn-and-audit-first` }],
  },
];

export interface AdmissionLayer {
  check: string;
  runs: string;
  action: string;
  scope: string;
}

/** Every admission check on the application namespaces, as the cluster ran them on the recording date. */
export const ADMISSION_LAYERS: AdmissionLayer[] = [
  { check: "Pod Security, baseline", runs: "API server", action: "Deny", scope: "app-dev, app-staging, app-prod" },
  { check: "Pod Security, restricted", runs: "API server", action: "Warn and audit", scope: "the same namespaces" },
  { check: "Six native policies (latest tag, privileged, host namespaces, hostPath, limits, root)", runs: "API server", action: "Warn and audit", scope: "every namespace except the platform's own" },
  { check: "Pipeline signature", runs: "Kyverno", action: "Deny", scope: "the application's images, in all three environments" },
  { check: "Signed QA attestation", runs: "Kyverno", action: "Deny", scope: "the application's images, in production" },
  { check: "Labels and the private registry", runs: "Kyverno", action: "Warn and audit", scope: "the three environments" },
  { check: "Default seccomp profile", runs: "Kyverno", action: "Fills it in", scope: "pods that set none" },
];

export interface AdmissionLimit {
  title: string;
  body: string;
}

export const ADMISSION_LIMITS: AdmissionLimit[] = [
  {
    title: "Kyverno fails open",
    body: "It runs as one replica, and every Kyverno policy is set to be skipped when Kyverno is down or slow, so an outage never blocks a workload. While it is down, nothing it checks is checked. An alert, KyvernoAdmissionControllerDown, is the guard.",
  },
  {
    title: "Only at admission",
    body: "The checks run when a pod is created or changed. Nothing rescans what already runs: the background controller that would is switched off, to keep load off the slow disk under etcd.",
  },
  {
    title: "Signatures for one application",
    body: "The signature and QA checks cover the application's images from the private registry. Any other image gets a warning, not a refusal, as the last request shows.",
  },
  {
    title: "One recording, not monitoring",
    body: "These answers show how the checks behaved on the recording date. They are not a live view: if a policy changes, this page has to be recorded again.",
  },
];

export const ADMISSION_SOURCES: Evidence[] = [
  { label: "Policy design and status", href: `${K8S}/docs/policy.md` },
  { label: "Kyverno settings", href: `${K8S}/platform/kyverno/values.yaml` },
];
