/**
 * One real pipeline run, from a merge to a scanned staging environment, for /ci-cd/run. Same rules as platform.ts.
 *
 * Checked on 2026-12-20 against three sources:
 * - the pull requests on GitHub, where every time given to the minute comes from;
 * - Jenkins' own metrics, read-only: when delivery run #3 started, how long it and each stage took, and its result;
 * - the running cluster, read-only: which image digest dev, staging and production run.
 * The Jenkins logs and the ZAP report are not public: Jenkins is reachable only on the private network.
 */
import type { Evidence } from "./platform";

export const RUN_PATH = "/ci-cd/run";

/** The page's sections, in order: each is an anchor other pages may link to. */
export const RUN_SECTIONS = ["timeline", "one-line", "timing", "production", "since"] as const;

const API = "https://github.com/iam-sebastien/mnmsw-api-spec";
const K8S = "https://github.com/iam-sebastien/mnmsw-k8s";
export const RUN_COMMIT = "30901508ff2fef47679128a8406a7cb262381521";
const AT_COMMIT = `${API}/blob/${RUN_COMMIT}`;

export const RUN_VERSION = "0.1.0-30901508ff2f-24";
export const RUN_DIGEST = "sha256:729f35fd1846c7332188fa24be906fa5f15bedf09c56c0ff134672577f80e5c7";

export interface RunFact {
  label: string;
  value: string;
  href?: string;
}

export const RUN_FACTS: RunFact[] = [
  { label: "Commit", value: "30901508ff2f", href: `${API}/commit/${RUN_COMMIT}` },
  { label: "CI build", value: "#24" },
  { label: "Image", value: RUN_VERSION },
  { label: "Reached", value: "dev and staging; not production yet" },
];

export interface RunStep {
  id: string;
  /** When the step ended, in UTC. Absent when Jenkins' public record does not give it. */
  at?: string;
  /** What the time column shows. */
  time: string;
  /** Shown above the time when the date changes. */
  day?: string;
  title: string;
  body: string;
  /** What the step produced or decided, in one line. */
  outcome?: string;
  refused?: boolean;
  evidence: Evidence[];
}

export const RUN_STEPS: RunStep[] = [
  {
    id: "merge",
    at: "2026-12-19T23:06:26Z",
    time: "23:06",
    day: "19 Dec",
    title: "The change merges",
    body: "Pull request #70 made one Jenkins run do the whole CI pipeline. Before it, an image needed three runs started by hand, and build #23 had failed because no signing run came between them. GitHub Actions checked the pull request first: in 58 seconds it ran the tests, built and smoke-tested the runtime image, and scanned the source and the image with Trivy.",
    outcome: "Merged as commit 30901508ff2f.",
    evidence: [{ label: "Pull request #70", href: `${API}/pull/70` }],
  },
  {
    id: "build",
    time: "by 23:32",
    title: "CI build #24",
    body: "A person started the build in Jenkins: there was no push webhook yet. One run checked the git history for secrets with Gitleaks, the dependencies, Dockerfile and licences with Trivy, ran the tests, and waited for SonarQube's quality gate. Then Kaniko built the image and pushed it to Nexus, Trivy scanned the image and wrote its CycloneDX SBOM, and Cosign signed the digest and attested the SBOM. Each of these stops the run when it fails, so an image reaches the hand-over only if every one passed.",
    outcome: `One image, tagged ${RUN_VERSION}: the version, the commit and the build number.`,
    evidence: [{ label: "Jenkinsfile at this commit", href: `${AT_COMMIT}/Jenkinsfile` }],
  },
  {
    id: "dev-pull-request",
    at: "2026-12-19T23:32:24Z",
    time: "23:32",
    title: "The pipeline opens the dev pull request",
    body: "Delivery run #2 verified the signature again, then opened a pull request in the GitOps repository, as a GitHub App rather than as a person. It changes one line: the image digest in the dev overlay. The repository's checks (tests, manifests, charts, secrets) passed in 29 seconds.",
    evidence: [{ label: "Pull request #149", href: `${K8S}/pull/149` }],
  },
  {
    id: "refused",
    at: "2026-12-19T23:37:53Z",
    time: "23:37",
    title: "Merged, and the cluster refuses it",
    body: "Dev promotions still needed a person then, and one merged it. Argo CD's automated sync applied it, and Kyverno denied the update to the dev Deployment: this was the first rollout since the signature policy went live the day before. The policy could not read the signature from the private registry, because Kyverno did not trust the private certificate authority. It also expected an entry in Sigstore's public transparency log, which the pipeline does not write, on purpose.",
    outcome: "Refused. Dev kept running the previous image, so nothing broke.",
    refused: true,
    evidence: [{ label: "The denial, quoted in #150", href: `${K8S}/pull/150` }],
  },
  {
    id: "fix",
    at: "2026-12-19T23:56:59Z",
    time: "23:56",
    title: "The fix is a pull request too",
    body: "Opened at 23:45. trust-manager now publishes the private CA into Kyverno's namespace, where it is added to Kyverno's trusted certificates rather than replacing them, and the policy no longer asks for a transparency-log entry. The check that matters still holds: the signature must verify against the pipeline's public key. Argo CD does not retry a failed automated sync for the same commit, so dev needed one more sync. Then it ran the new image.",
    outcome: "19 minutes from the refused merge to the merged fix.",
    evidence: [
      { label: "Pull request #150", href: `${K8S}/pull/150` },
      { label: "The policy notes", href: `${K8S}/blob/main/docs/policy.md` },
    ],
  },
  {
    id: "staging-pull-request",
    at: "2026-12-20T00:22:33Z",
    time: "00:22",
    day: "20 Dec",
    title: "Dev answers, and staging is proposed",
    body: `Delivery run #3 started at 00:18. It verified the signature again, confirmed that dev answered with version ${RUN_VERSION}, and opened the staging pull request. The promotion script refuses a staging digest that dev does not run, so staging only ever takes what dev already runs.`,
    evidence: [
      { label: "Pull request #151", href: `${K8S}/pull/151` },
      { label: "promote-image.sh", href: `${K8S}/blob/main/scripts/promote-image.sh` },
    ],
  },
  {
    id: "staging",
    at: "2026-12-20T00:37:58Z",
    time: "00:37",
    title: "A person merges staging",
    body: "Staging always needs a person: it merged 15 minutes after the pull request opened. Staging had never run an image before. Until this pull request its overlay held the all-zero placeholder digest. The delivery job waited until staging answered with the new version, at about 00:39.",
    evidence: [{ label: "The staging change", href: `${K8S}/pull/151/files` }],
  },
  {
    id: "scan",
    at: "2026-12-20T00:52:23Z",
    time: "00:52",
    title: "OWASP ZAP scans staging",
    body: "The last stage ran ZAP's API scan against staging. It reads the OpenAPI file, so every documented route is in scope, and it runs passive checks only, which is safe on a shared environment. A single warning fails the delivery. The scan took 13 minutes, and the run ended successfully.",
    outcome: "Passed: 1 hour 46 minutes from the merge to a scanned staging, with one image and no rebuild.",
    evidence: [{ label: "Jenkinsfile.deliver at this commit", href: `${AT_COMMIT}/Jenkinsfile.deliver` }],
  },
];

export interface DigestChange {
  environment: string;
  pullRequest: Evidence;
  before: string;
  after: string;
}

/** The whole deploy, as the two pull requests changed it. */
export const DIGEST_CHANGES: DigestChange[] = [
  {
    environment: "dev",
    pullRequest: { label: "#149", href: `${K8S}/pull/149/files` },
    before: "digest: sha256:84e3204e216915ae5903b3cc30e5350a54fe50c81fabf3c8c764576ae7f2ec75 # 0.1.0-7326809cecc3-15",
    after: `digest: ${RUN_DIGEST} # ${RUN_VERSION}`,
  },
  {
    environment: "staging",
    pullRequest: { label: "#151", href: `${K8S}/pull/151/files` },
    before: `digest: sha256:${"0".repeat(64)}`,
    after: `digest: ${RUN_DIGEST} # ${RUN_VERSION}`,
  },
];

export interface RunTiming {
  span: string;
  took: string;
}

export const RUN_TIMING: RunTiming[] = [
  { span: "Merge to the dev pull request", took: "26 minutes, with CI build #24 in between" },
  { span: "Refused rollout to merged fix", took: "19 minutes" },
  { span: "Staging pull request to a person's merge", took: "15 minutes" },
  { span: "ZAP scan of staging", took: "13 minutes" },
  { span: "Merge to a scanned staging", took: "1 hour 46 minutes" },
  { span: "Images built", took: "One. Dev and staging run the same digest." },
];

export const PRODUCTION_PATH = {
  body: "On 20 December production had no image at all: its overlay still held the placeholder digest. The path is built and enforced. A QA sign-off job records a signed attestation on this exact digest, with a key of its own. The release job checks the signature, the SBOM attestation and the sign-off, waits for an approval in Jenkins, then opens the production pull request, which a person merges. Kyverno refuses a production pod whose image has no QA attestation.",
  evidence: [
    { label: "Jenkinsfile.signoff", href: `${API}/blob/main/Jenkinsfile.signoff` },
    { label: "Jenkinsfile.release", href: `${API}/blob/main/Jenkinsfile.release` },
    { label: "Kyverno policies", href: `${K8S}/blob/main/platform/kyverno/extras/policies.yaml` },
  ] satisfies Evidence[],
  follow: { label: "The cluster refusing this image in production", href: "/devsecops/admission#production-without-qa" },
};

export interface RunChange {
  title: string;
  body: string;
  evidence: Evidence[];
}

export const RUN_CHANGES: RunChange[] = [
  {
    title: "Kyverno can check the pipeline's signatures",
    body: "The fix from this run. The policy notes now name both things the check needs, so the next person does not find them the same way.",
    evidence: [{ label: "#150", href: `${K8S}/pull/150` }],
  },
  {
    title: "Dev promotions merge themselves",
    body: "A workflow approves a promotion only if it is exactly what the pipeline makes (its App, its branch name, one changed digest line), then turns on auto-merge. Staging and production still need a person. GitHub blocked its first trigger, and #154 changed it; no promotion has gone through it yet.",
    evidence: [
      { label: "#152", href: `${K8S}/pull/152` },
      { label: "#154", href: `${K8S}/pull/154` },
    ],
  },
  {
    title: "QA signs with its own key",
    body: "The QA sign-off and the build signature use separate keys, and production admission requires the QA attestation.",
    evidence: [
      { label: "mnmsw-api-spec #72", href: `${API}/pull/72` },
      { label: "mnmsw-k8s #153", href: `${K8S}/pull/153` },
    ],
  },
  {
    title: "A push can start the build",
    body: "GitHub's push webhook reaches Jenkins through one public path, and Jenkins accepts only calls signed with a shared secret. It was added on 20 December and is not switched on yet, so a person still starts each build.",
    evidence: [{ label: "#155", href: `${K8S}/pull/155` }],
  },
];

export const RUN_SOURCES: Evidence[] = [
  { label: "The release contract", href: `${K8S}/blob/main/docs/release-contract.md` },
  { label: "Release runbook", href: `${API}/blob/main/docs/runbooks/production-release.md` },
];
