/**
 * Copy for the home page sections after the orbit. Each line restates something platform.ts already sources; keep
 * the two in step, and claim nothing here that a platform page does not show.
 */

export interface PipelineStage {
  title: string;
  tools: string[];
  body: string;
  /** What the stage hands to the next one. */
  leaves: string;
}

export const PIPELINE_STAGES: PipelineStage[] = [
  {
    title: "Check the source",
    tools: ["Gitleaks", "Trivy"],
    body: "Gitleaks scans the whole git history. Trivy checks dependencies, the Dockerfile and licences before anything is built.",
    leaves: "A clean tree, or a failed run",
  },
  {
    title: "Test",
    tools: ["Python tests", "Vitest", "SonarQube"],
    body: "The Python and frontend tests run first, so SonarQube's quality gate includes the coverage they just wrote.",
    leaves: "Coverage and a quality gate",
  },
  {
    title: "Build",
    tools: ["Kaniko", "Nexus"],
    body: "Kaniko builds one image in a short-lived agent pod, with no Docker daemon, and pushes it to Nexus.",
    leaves: "One image, one digest",
  },
  {
    title: "Scan",
    tools: ["Trivy", "CycloneDX"],
    body: "Trivy scans the pushed image, and the pipeline records a CycloneDX SBOM for that digest.",
    leaves: "A scan report and an SBOM",
  },
  {
    title: "Sign",
    tools: ["Cosign"],
    body: "Cosign signs the digest and attests the SBOM, and the pipeline verifies both before it hands the image on.",
    leaves: "A signature and an attestation",
  },
  {
    title: "Deliver",
    tools: ["GitOps pull request"],
    body: "The delivery job opens a pull request in the GitOps repository that changes one environment's image digest.",
    leaves: "A change someone can review",
  },
];

export const ENVIRONMENTS = ["dev", "staging", "prod"] as const;

export interface PromotionStep {
  env: (typeof ENVIRONMENTS)[number];
  title: string;
  body: string;
  gate: string;
  /** What the illustration shows for dev, staging and prod at this step. */
  panel: [string, string, string];
}

export const PROMOTION_STEPS: PromotionStep[] = [
  {
    env: "dev",
    title: "Dev merges itself",
    body: "The dev pull request merges once its checks pass, and Argo CD rolls the new digest out.",
    gate: "Checks pass",
    panel: ["New digest", "Previous digest", "Previous digest"],
  },
  {
    env: "staging",
    title: "Staging needs a person",
    body: "Someone merges the staging pull request. OWASP ZAP then runs its passive scan against every documented route.",
    gate: "A person merges",
    panel: ["New digest", "New digest, ZAP passive scan", "Previous digest"],
  },
  {
    env: "prod",
    title: "Production needs QA evidence",
    body: "A QA sign-off records a signed attestation for that exact digest, and the release job promotes it. The cluster refuses production pods without it.",
    gate: "Signed QA attestation",
    panel: ["New digest", "New digest", "New digest, admitted with attestation"],
  },
  {
    env: "prod",
    title: "Rollback is a revert",
    body: "A pull request restores the last known-good digest, reviewed like any other promotion. Nothing is rebuilt.",
    gate: "The same review",
    panel: ["New digest", "New digest", "Last known-good digest"],
  },
];

export const PILLARS: Record<string, string> = {
  "/kubernetes": "Seven nodes, networking, storage, identity and backups, each declared in Git.",
  "/ci-cd": "One CI run per commit, and every promotion a pull request.",
  "/devsecops": "Scans, a signature, an attested SBOM and admission control.",
  "/observability": "Metrics, logs and traces, and a status that admits when it is stale.",
};

export const ACCESS = {
  public: [
    "An aggregate status: healthy, degraded or unavailable, with the time it was checked.",
    "Architecture drawn from the repositories, not from a live inventory.",
    "The public pod mounts no Kubernetes token.",
  ],
  private: [
    "Node readiness and kubelet versions, Argo CD sync and workload health.",
    "Reachable only on the tailnet, after a Keycloak sign-in.",
    "Read-only: the collector can list what it reports and change nothing.",
  ],
};
