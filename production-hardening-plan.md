# Production hardening execution plan

## Current release gate

- CI main is green and the one-run/build-once pipeline is merged.
- Dev is healthy and serves the current image.
- Staging and production are degraded because their overlays still reference the
  zero digest. Staging PR #151 is mergeable and must be merged/synchronized before
  QA can run.
- Jenkins and Nexus are Healthy but OutOfSync with orphaned-resource warnings.
- The live cluster is healthy at the node layer, but Kubernetes patch versions are
  mixed and need convergence.

## Phase 1 — prove the current release path

1. Merge and synchronize the staging promotion PR.
2. Confirm staging pulls the real digest, passes readiness, and reports the expected
   version.
3. Run the ZAP/API QA path and retain the report.
4. Run the QA sign-off job for the exact digest.
5. Run the production release job and merge the production GitOps PR through branch
   protection.
6. Confirm production health, image digest and reported version.
7. Roll back through a reviewed Git PR and confirm Argo CD recovery.

These steps require live Jenkins/GitHub/Argo access and human approval; they are not
performed automatically by this coding session.

## Phase 2 — close production risks

### Security

- Give QA sign-off its own Cosign key and make the release job trust that key, so the
  build signer cannot forge QA approval.
- Decide whether production admission must require the signed QA attestation in
  addition to the image signature; implement that policy if it is a hard requirement.
- Replace the `cosign:v3.1.6-dev` shell workaround in build/signoff/release jobs with a
  stable, shell-capable, internally pinned signing image.

### GitOps and operations

- Inspect and classify Jenkins/Nexus orphaned resources; remove only confirmed stale
  objects or document intentional retention.
- Decide whether Jenkins `selfHeal: false` and `prune: false` are still required. If
  retained, add an explicit drift alarm/runbook; if not, enable controlled convergence.
- Update stale overlay comments that say staging/production are disabled while their
  Argo applications are active.
- Converge all seven Kubernetes nodes to the approved v1.34 patch release.

### Verification

- Add/keep tests for digest promotion, QA-attestation enforcement, rollback and
  stale-delivery cleanup.
- Re-run API tests, CI workflow checks, Kustomize/Helm validation, shell tests and
  Kyverno server-side policy validation.
- Record the exact release evidence: CI run, digest, SBOM, signatures, ZAP report,
  QA approver, PRs, Argo sync and rollback result.

## Stop conditions

- Do not call the system production-ready while staging or production is Degraded.
- Do not merge a production promotion while the digest is a zero placeholder.
- Do not rotate signing credentials without a coordinated update to Jenkins, release
  verification and admission policy.
- Do not enable automatic GitOps pruning until orphaned resources are classified.
